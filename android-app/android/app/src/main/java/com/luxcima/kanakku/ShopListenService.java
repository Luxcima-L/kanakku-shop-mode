package com.luxcima.kanakku;

// Kanakku Shop Mode, phase 2 (TEST) © 2026 Luxcima L.
// Keeps listening while the phone is locked or another app is open.
// Records pieces of about 30 seconds, sends each to Kanakku's server (/api/shop-listen, where Gemini listens),
// keeps Gemini's answer in a small queue for the app, and deletes the audio file right away.
// Android shows a "Kanakku is listening" notification the whole time, and the owner can stop it from there.

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.webkit.CookieManager;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.util.ArrayList;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

public class ShopListenService extends Service {
    static final String CHANNEL = "kanakku_shop_mode_v2";   // v2: normal importance (silent), so Samsung keeps it visible
    static final String PREFS = "kanakku_shop_mode";
    static final String ACTION_STOP = "com.luxcima.kanakku.SHOP_STOP";
    static final int NOTE_ID = 4207;
    static final long PIECE_MS = 30_000;
    private long pieceMs = PIECE_MS;   // 30 s by default; 10 s when the owner picks faster updates in Settings

    static volatile boolean running = false;
    static volatile long startedAt = 0;
    static volatile int piecesSent = 0;
    static final java.util.concurrent.atomic.AtomicInteger inFlight = new java.util.concurrent.atomic.AtomicInteger(0);   // pieces Gemini is still working on
    static final String ACTION_FLUSH = "com.luxcima.kanakku.SHOP_FLUSH";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private ExecutorService uploads = Executors.newSingleThreadExecutor();
    private MediaRecorder recorder;
    private File current;
    private long currentStart;
    private String origin = "";
    private String products = "[]";
    private String previousHeard = "";
    private PowerManager.WakeLock wake;
    private int mediaSecs = 0;   // seconds in this piece while a video or song played on the phone
    private int callSecs = 0;    // seconds in this piece while a phone or WhatsApp call was on
    private int loudSecs = 0;    // seconds in this piece with voice-level sound at the mic
    static final int LOUD = 1000;   // mic level (0-32767) that counts as someone speaking near the phone

    // ---- Live captions (Settings → Shop Mode updates → Live captions), Android 13 and newer ----
    // Android gives the mic to one listener at a time, so in this mode Kanakku records the sound itself (AudioRecord)
    // and hands the SAME sound to two places: the 30-second piece for Gemini, and the phone's speech recognizer for captions.
    static volatile String capLive = "";
    static final ArrayList<String> capFinal = new ArrayList<>();
    static volatile String capError = "";
    private boolean captions = false;
    private String capLang = "en-IN";
    private AudioRecord rec;
    private Thread recThread;
    private volatile FileOutputStream wavOut;
    private volatile OutputStream pipeOut;
    private volatile int peak = 0;
    private SpeechRecognizer recognizer;
    private ParcelFileDescriptor pipeRead;
    // Sound for the captions goes through a small queue, so a slow recognizer never holds up the recording,
    // and old sound is thrown away (captions must be about what is said NOW, not 5 seconds ago).
    private final LinkedBlockingQueue<byte[]> capQ = new LinkedBlockingQueue<>(5);   // at most 0.5 s waiting
    private Thread pipeThread;
    private boolean onDevice = true;   // the phone's own recognizer first (fast, no internet wait); the cloud one if it lacks the language

    // Every second: is the phone playing a video or music, is a call on, and is anyone speaking?
    private final Runnable mediaCheck = new Runnable() {
        @Override public void run() {
            if (!running) return;
            try {
                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                if (am != null) {
                    if (am.isMusicActive()) mediaSecs++;
                    int mode = am.getMode();   // a phone or WhatsApp call takes the mic: Kanakku would only get silence
                    if (mode == AudioManager.MODE_IN_CALL || mode == AudioManager.MODE_IN_COMMUNICATION) callSecs++;
                }
            } catch (Exception ignored) { }
            try { if (recorder != null && recorder.getMaxAmplitude() >= LOUD) loudSecs++; } catch (Exception ignored) { }
            if (rec != null) { if (peak >= LOUD) loudSecs++; peak = 0; }
            handler.postDelayed(this, 1000);
        }
    };

    // Decides what happens to a finished piece. Only pieces with real speech go to Gemini,
    // so Gemini is never asked to "hear" silence (that is when it makes things up).
    private void finishPiece(File done, long at, int media, int call, int loud) {
        if (done == null) return;
        long secs = pieceMs / 1000; String skip = call >= 3 ? "call" : media >= Math.min(8, secs - 2) ? "video" : loud < 2 ? "quiet" : null;
        if (skip == null) { upload(done, at); return; }
        done.delete();
        previousHeard = "";   // old words must not leak into the next piece
        note(at, skip);
    }

    private final Runnable rotate = new Runnable() {
        @Override public void run() {
            if (!running) return;
            File done = current; long doneAt = currentStart; int media = mediaSecs, call = callSecs, loud = loudSecs; mediaSecs = callSecs = loudSecs = 0;
            if (rec != null) nextWav(); else { stopRecorder(); startRecorder(); }
            finishPiece(done, doneAt, media, call, loud);
            try { ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).notify(NOTE_ID, notification()); } catch (Exception ignored) { }
            handler.postDelayed(this, pieceMs);
        }
    };

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) { stopListening(); return START_NOT_STICKY; }
        if (intent != null && ACTION_FLUSH.equals(intent.getAction())) {   // "Process now": send the piece so far without waiting for the timer
            if (running && System.currentTimeMillis() - currentStart > 1500) { handler.removeCallbacks(rotate); handler.post(rotate); }
            return START_NOT_STICKY;
        }
        if (running) return START_NOT_STICKY;
        if (intent != null) {
            origin = intent.getStringExtra("origin") != null ? intent.getStringExtra("origin") : "";
            products = intent.getStringExtra("products") != null ? intent.getStringExtra("products") : "[]";
            int sec = intent.getIntExtra("pieceSec", 30); pieceMs = (sec >= 10 && sec <= 30 ? sec : 30) * 1000L;
            captions = intent.getBooleanExtra("captions", false) && Build.VERSION.SDK_INT >= 33;
            String cl = intent.getStringExtra("captionLang"); capLang = cl != null && cl.matches("[a-z]{2}-[A-Z]{2}") ? cl : "en-IN";
        }
        Notification n = notification();
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        else startForeground(NOTE_ID, n);
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "kanakku:shopmode");
        wake.acquire(14 * 60 * 60 * 1000L);   // at most 14 hours, then Android lets go by itself
        if (uploads.isShutdown()) uploads = Executors.newSingleThreadExecutor();
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putBoolean("finished", false).apply();
        running = true; startedAt = System.currentTimeMillis(); piecesSent = 0; previousHeard = "";
        synchronized (capFinal) { capFinal.clear(); } capLive = ""; capError = "";
        if (!(captions && startCaptionAudio())) startRecorder();   // captions not possible: the normal recorder, as before
        mediaSecs = callSecs = loudSecs = 0;
        handler.postDelayed(rotate, pieceMs);
        handler.postDelayed(mediaCheck, 1000);
        return START_NOT_STICKY;
    }

    private Notification notification() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Shop Mode", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Shows while Kanakku Shop Mode is listening");
            ch.setSound(null, null); ch.enableVibration(false); ch.setShowBadge(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
        int imm = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        PendingIntent open = PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), imm);
        PendingIntent stop = PendingIntent.getService(this, 2, new Intent(this, ShopListenService.class).setAction(ACTION_STOP), imm);
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("Kanakku Shop Mode")
            .setContentText("கேட்கிறேன் · Listening to the shop" + (piecesSent > 0 ? " · " + piecesSent + " pieces" : ""))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setWhen(startedAt > 0 ? startedAt : System.currentTimeMillis())
            .setUsesChronometer(true)
            .setContentIntent(open)
            .addAction(0, "நிறுத்து · Stop", stop)
            .build();
    }

    private void startRecorder() {
        try {
            current = new File(getCacheDir(), "piece-" + System.currentTimeMillis() + ".m4a");
            currentStart = System.currentTimeMillis();
            recorder = Build.VERSION.SDK_INT >= 31 ? new MediaRecorder(this) : new MediaRecorder();
            recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            recorder.setAudioChannels(1);
            recorder.setAudioSamplingRate(16000);
            recorder.setAudioEncodingBitRate(32000);
            recorder.setOutputFile(current.getAbsolutePath());
            recorder.prepare();
            recorder.start();
        } catch (Exception e) {
            queue(currentStart, null, "Mic could not start: " + e.getClass().getSimpleName());
            recorder = null;
        }
    }

    private void stopRecorder() {
        if (recorder == null) return;
        try { recorder.stop(); } catch (Exception ignored) { if (current != null) current.delete(); current = null; }
        try { recorder.release(); } catch (Exception ignored) { }
        recorder = null;
    }

    private void upload(final File f, final long at) {
        inFlight.incrementAndGet();
        uploads.execute(() -> { try {
            try {
                if (f == null || !f.exists() || f.length() < 1500) return;
                String boundary = "----kanakku" + UUID.randomUUID();
                HttpURLConnection c = (HttpURLConnection) new URL(origin + "/api/shop-listen").openConnection();
                c.setConnectTimeout(20000); c.setReadTimeout(45000);
                c.setDoOutput(true); c.setRequestMethod("POST");
                c.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
                c.setRequestProperty("Origin", origin);   // the server only answers its own site
                String cookie = CookieManager.getInstance().getCookie(origin);   // the owner's login from the app
                if (cookie != null) c.setRequestProperty("Cookie", cookie);
                try (DataOutputStream out = new DataOutputStream(c.getOutputStream())) {
                    field(out, boundary, "products", products);
                    if (!previousHeard.isEmpty()) field(out, boundary, "previous", previousHeard);
                    boolean wav = f.getName().endsWith(".wav");
                    out.writeBytes("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + (wav ? "piece.wav" : "piece.m4a") + "\"\r\nContent-Type: " + (wav ? "audio/wav" : "audio/mp4") + "\r\n\r\n");
                    try (InputStream in = new FileInputStream(f)) { byte[] b = new byte[8192]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n); }
                    out.writeBytes("\r\n--" + boundary + "--\r\n");
                }
                int code = c.getResponseCode();
                InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
                String body = read(in);
                JSONObject d = body.isEmpty() ? new JSONObject() : new JSONObject(body);
                if (code == 200) {
                    String heard = d.optString("heard", "");
                    if (!heard.isEmpty()) previousHeard = heard.length() > 1200 ? heard.substring(heard.length() - 1200) : heard;
                    queue(at, d, null);
                } else {
                    queue(at, null, code == 401 ? "Please open Kanakku and log in" : d.optString("error", "Server error " + code));
                }
            } catch (Exception e) {
                queue(at, null, "No internet: will continue with the next piece");
            } finally {
                if (f != null) f.delete();   // audio is never kept
                piecesSent++;
            }
        } finally { inFlight.decrementAndGet(); } });
    }

    private static void field(DataOutputStream out, String boundary, String name, String value) throws Exception {
        out.writeBytes("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + name + "\"\r\n\r\n");
        out.write(value.getBytes(StandardCharsets.UTF_8));
        out.writeBytes("\r\n");
    }

    private static String read(InputStream in) throws Exception {
        if (in == null) return "";
        ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        return b.toString("UTF-8");
    }

    // Gemini's answers wait here until the app takes them (ShopListenerPlugin.drain).
    private synchronized void queue(long at, JSONObject d, String error) {
        try {
            SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
            JSONArray q = new JSONArray(p.getString("queue", "[]"));
            JSONObject piece = new JSONObject();
            piece.put("t", at);
            if (d != null) { piece.put("heard", d.optString("heard", "")); piece.put("items", d.optJSONArray("items") != null ? d.optJSONArray("items") : new JSONArray()); piece.put("talk", d.optJSONArray("talk") != null ? d.optJSONArray("talk") : new JSONArray()); }
            if (error != null) piece.put("error", error);
            q.put(piece);
            while (q.length() > 3000) q.remove(0);
            p.edit().putString("queue", q.toString()).apply();
        } catch (Exception ignored) { }
    }

    private synchronized void note(long at, String why) {
        try {
            SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
            JSONArray q = new JSONArray(p.getString("queue", "[]"));
            JSONObject piece = new JSONObject(); piece.put("t", at); piece.put("note", why); q.put(piece);
            p.edit().putString("queue", q.toString()).apply();
        } catch (Exception ignored) { }
    }

    private void stopListening() {
        if (!running) { stopSelf(); return; }
        running = false;
        handler.removeCallbacks(rotate); handler.removeCallbacks(mediaCheck);
        File last = current; long lastAt = currentStart; int media = mediaSecs, call = callSecs, loud = loudSecs;
        if (rec != null) stopCaptionAudio(); else stopRecorder();
        finishPiece(last, lastAt, media, call, loud);   // the last piece is checked the same way
        uploads.shutdown();
        new Thread(() -> {
            try { uploads.awaitTermination(60, TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
            getSharedPreferences(PREFS, MODE_PRIVATE).edit().putBoolean("finished", true).apply();
            try { if (wake != null && wake.isHeld()) wake.release(); } catch (Exception ignored) { }
            handler.post(() -> { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true); stopSelf(); });
        }).start();
    }

    // ---------- live captions: one mic, two listeners ----------
    private boolean startCaptionAudio() {
        try {
            int min = AudioRecord.getMinBufferSize(16000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            rec = new AudioRecord(MediaRecorder.AudioSource.MIC, 16000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, 16000));
            if (rec.getState() != AudioRecord.STATE_INITIALIZED) { rec.release(); rec = null; capError = "mic"; return false; }
            openWav();
            rec.startRecording();
            recThread = new Thread(() -> {
                byte[] buf = new byte[3200];   // 0.1 s of sound
                while (running) {
                    AudioRecord r0 = rec; if (r0 == null) break;
                    int n; try { n = r0.read(buf, 0, buf.length); } catch (Exception e) { break; }
                    if (n <= 0) continue;
                    int p = 0; for (int i = 0; i + 1 < n; i += 2) { int v = Math.abs((short) ((buf[i] & 0xff) | (buf[i + 1] << 8))); if (v > p) p = v; }
                    if (p > peak) peak = p;
                    FileOutputStream w = wavOut; if (w != null) { try { w.write(buf, 0, n); } catch (Exception ignored) { } }
                    if (pipeOut != null) { byte[] c = java.util.Arrays.copyOf(buf, n); if (!capQ.offer(c)) { capQ.poll(); capQ.offer(c); } }
                }
            }, "kanakku-captions");
            recThread.start();
            pipeThread = new Thread(() -> {   // hands the queued sound to the recognizer
                while (running && rec != null) {
                    try {
                        byte[] c = capQ.poll(200, TimeUnit.MILLISECONDS);
                        OutputStream o = pipeOut;
                        if (c != null && o != null) o.write(c);
                    } catch (InterruptedException ie) { break; }
                    catch (Exception e) { pipeOut = null; capQ.clear(); handler.postDelayed(this::restartRecognizer, 200); }
                }
            }, "kanakku-captions-pipe");
            pipeThread.start();
            handler.post(this::startRecognizer);
            return true;
        } catch (Exception e) { capError = "mic"; try { if (rec != null) rec.release(); } catch (Exception ignored) { } rec = null; return false; }
    }

    private void openWav() {
        try {
            current = new File(getCacheDir(), "piece-" + System.currentTimeMillis() + ".wav");
            currentStart = System.currentTimeMillis();
            FileOutputStream f = new FileOutputStream(current);
            f.write(new byte[44]);   // the header is written when the piece is closed
            wavOut = f;
        } catch (Exception e) { wavOut = null; current = null; }
    }

    private void closeWav(File f, FileOutputStream out) {
        try { if (out != null) out.close(); } catch (Exception ignored) { }
        if (f == null || !f.exists()) return;
        try (RandomAccessFile r = new RandomAccessFile(f, "rw")) {
            long data = Math.max(0, r.length() - 44);
            byte[] h = new byte[44];
            java.nio.ByteBuffer b = java.nio.ByteBuffer.wrap(h).order(java.nio.ByteOrder.LITTLE_ENDIAN);
            b.put("RIFF".getBytes()).putInt((int) (36 + data)).put("WAVE".getBytes()).put("fmt ".getBytes()).putInt(16).putShort((short) 1).putShort((short) 1)
             .putInt(16000).putInt(32000).putShort((short) 2).putShort((short) 16).put("data".getBytes()).putInt((int) data);
            r.seek(0); r.write(h);
        } catch (Exception ignored) { }
    }

    private void nextWav() {   // the finished piece closes and a new one starts, without stopping the mic
        File done = current; FileOutputStream out = wavOut; wavOut = null;
        openWav();
        closeWav(done, out);
    }

    private void stopCaptionAudio() {
        AudioRecord r = rec; rec = null;
        try { if (r != null) { r.stop(); r.release(); } } catch (Exception ignored) { }
        onDevice = true;
        try { if (recThread != null) recThread.join(500); } catch (Exception ignored) { }
        try { if (pipeThread != null) pipeThread.interrupt(); } catch (Exception ignored) { }
        capQ.clear();
        File done = current; FileOutputStream out = wavOut; wavOut = null; closeWav(done, out);
        handler.post(this::stopRecognizer);
    }

    private void startRecognizer() {
        if (Build.VERSION.SDK_INT < 33 || !running || rec == null) return;   // feeding our own sound to the recognizer needs Android 13
        try {
            if (!SpeechRecognizer.isRecognitionAvailable(this)) { capError = "unavailable"; return; }
            capQ.clear();   // start from what is being said now
            ParcelFileDescriptor[] pipe = ParcelFileDescriptor.createPipe();
            pipeRead = pipe[0];
            pipeOut = new ParcelFileDescriptor.AutoCloseOutputStream(pipe[1]);
            boolean dev = onDevice && Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(this);
            recognizer = dev ? SpeechRecognizer.createOnDeviceSpeechRecognizer(this) : SpeechRecognizer.createSpeechRecognizer(this);
            final boolean usingDevice = dev;
            recognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onPartialResults(Bundle b) { String t = best(b); if (t != null) capLive = t; }
                @Override public void onSegmentResults(Bundle b) { addFinal(best(b)); }
                @Override public void onResults(Bundle b) { addFinal(best(b)); handler.postDelayed(ShopListenService.this::restartRecognizer, 50); }
                @Override public void onEndOfSegmentedSession() { handler.postDelayed(ShopListenService.this::restartRecognizer, 300); }
                @Override public void onError(int error) {
                    if (error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED || error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE || (usingDevice && error == SpeechRecognizer.ERROR_SERVER_DISCONNECTED)) {
                        if (usingDevice) { onDevice = false; handler.postDelayed(ShopListenService.this::restartRecognizer, 100); return; }   // try the cloud recognizer
                        capError = "language"; return;
                    }
                    handler.postDelayed(ShopListenService.this::restartRecognizer, 250);
                }
                @Override public void onReadyForSpeech(Bundle b) { capError = ""; }
                @Override public void onBeginningOfSpeech() { }
                @Override public void onRmsChanged(float v) { }
                @Override public void onBufferReceived(byte[] b) { }
                @Override public void onEndOfSpeech() { }
                @Override public void onEvent(int t, Bundle b) { }
            });
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, capLang);
            i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            i.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE, pipeRead);
            i.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_CHANNEL_COUNT, 1);
            i.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_ENCODING, AudioFormat.ENCODING_PCM_16BIT);
            i.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_SAMPLING_RATE, 16000);
            i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 800L);
            i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 800L);
            recognizer.startListening(i);
        } catch (Exception e) { capError = "unavailable"; stopRecognizer(); }
    }

    private void restartRecognizer() { if (!running || rec == null) return; stopRecognizer(); startRecognizer(); }

    private void stopRecognizer() {
        OutputStream o = pipeOut; pipeOut = null;
        try { if (o != null) o.close(); } catch (Exception ignored) { }
        try { if (pipeRead != null) pipeRead.close(); } catch (Exception ignored) { }
        pipeRead = null;
        try { if (recognizer != null) { recognizer.cancel(); recognizer.destroy(); } } catch (Exception ignored) { }
        recognizer = null;
    }

    private static String best(Bundle b) {
        if (b == null) return null;
        ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return r != null && !r.isEmpty() && r.get(0) != null && !r.get(0).trim().isEmpty() ? r.get(0).trim() : null;
    }

    private static void addFinal(String t) {
        if (t == null) return;
        synchronized (capFinal) { capFinal.add(t); while (capFinal.size() > 4) capFinal.remove(0); }
        capLive = "";
    }

    @Override
    public void onDestroy() {
        running = false;
        handler.removeCallbacks(rotate); handler.removeCallbacks(mediaCheck);
        if (rec != null) stopCaptionAudio(); else stopRecorder();
        try { if (wake != null && wake.isHeld()) wake.release(); } catch (Exception ignored) { }
        super.onDestroy();
    }
}
