package in.taraveda.app;

import android.os.Bundle;
import android.util.DisplayMetrics;
import android.view.View;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);

        final View rootView = findViewById(android.R.id.content);
        if (rootView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, windowInsets) -> {
                Insets sysBars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
                Insets imeInsets = windowInsets.getInsets(WindowInsetsCompat.Type.ime());

                DisplayMetrics dm = getResources().getDisplayMetrics();
                float density = dm.density > 0 ? dm.density : 1.0f;

                int topDp = Math.round(sysBars.top / density);
                int bottomDp = Math.round(sysBars.bottom / density);
                int imeDp = Math.max(0, Math.round((imeInsets.bottom - sysBars.bottom) / density));

                final WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                if (webView != null) {
                    final String js = String.format(
                        "document.documentElement.style.setProperty('--safe-area-inset-top', '%dpx');" +
                        "document.documentElement.style.setProperty('--safe-area-inset-bottom', '%dpx');" +
                        "document.documentElement.style.setProperty('--keyboard-inset-height', '%dpx');",
                        topDp, bottomDp, imeDp
                    );
                    webView.post(() -> webView.evaluateJavascript(js, null));
                }

                return windowInsets;
            });
        }
    }
}
