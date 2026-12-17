package app.nihongoscript;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // local plugins must be registered before the bridge starts
        registerPlugin(NihongoAuthPlugin.class);
        super.onCreate(savedInstanceState);
        // The pages are laid out in px like the design; Android's font-size setting would otherwise
        // scale every text inside the WebView and push headers and dialogs out of place.
        getBridge().getWebView().getSettings().setTextZoom(100);
    }
}
