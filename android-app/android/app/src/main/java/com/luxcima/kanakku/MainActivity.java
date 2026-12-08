package com.luxcima.kanakku;

import android.media.AudioManager;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShopListenerPlugin.class);   // Shop Mode background listening
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);   // volume buttons control Kanakku's voice (media volume)
    }
}
