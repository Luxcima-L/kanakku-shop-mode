package com.luxcima.kanakku;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShopListenerPlugin.class);   // Shop Mode background listening
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
