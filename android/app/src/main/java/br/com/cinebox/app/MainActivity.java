package br.com.cinebox.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ImmersivePlugin.class);
        registerPlugin(NetworkInfoPlugin.class);
        registerPlugin(NewTitlesPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
