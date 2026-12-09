package in.taraveda.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.DisplayMetrics;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import java.util.Locale;

public class MainActivity extends BridgeActivity {
    private TextToSpeech tts;
    private SpeechRecognizer speechRecognizer;
    private static final int REQ_AUDIO = 4401;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);

        // Edge-to-edge system bar & IME insets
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

        // On-device TextToSpeech (hi-IN / en-IN)
        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                tts.setLanguage(new Locale("en", "IN"));
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {
                        emitJs("window.onTaraVedaTtsState && window.onTaraVedaTtsState('speaking');");
                    }

                    @Override
                    public void onDone(String utteranceId) {
                        emitJs("window.onTaraVedaTtsState && window.onTaraVedaTtsState('idle');");
                    }

                    @Override
                    public void onError(String utteranceId) {
                        emitJs("window.onTaraVedaTtsState && window.onTaraVedaTtsState('idle');");
                    }
                });
            }
        });

        // Register native voice bridge on WebView (TaraVedaNative + TaraVedaVoice alias)
        final WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            TaraVedaVoiceBridge voiceBridge = new TaraVedaVoiceBridge();
            webView.addJavascriptInterface(voiceBridge, "TaraVedaNative");
            webView.addJavascriptInterface(voiceBridge, "TaraVedaVoice");
        }
    }

    private void emitJs(String script) {
        final WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.post(() -> webView.evaluateJavascript(script, null));
        }
    }

    private class TaraVedaVoiceBridge {
        @JavascriptInterface
        public void speak(String text, String langTag) {
            if (tts == null || text == null) return;
            Locale loc = "hi-IN".equals(langTag) ? new Locale("hi", "IN") : new Locale("en", "IN");
            tts.setLanguage(loc);
            Bundle params = new Bundle();
            params.putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, "taraveda_utt");
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, "taraveda_utt");
        }

        @JavascriptInterface
        public void stop() {
            if (tts != null) {
                tts.stop();
                emitJs("window.onTaraVedaTtsState && window.onTaraVedaTtsState('idle');");
            }
        }

        @JavascriptInterface
        public void startListening(String langTag) {
            runOnUiThread(() -> {
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                        != PackageManager.PERMISSION_GRANTED) {
                    ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.RECORD_AUDIO}, REQ_AUDIO);
                    emitJs("window.onTaraVedaSttState && window.onTaraVedaSttState('idle');");
                    return;
                }
                if (speechRecognizer == null) {
                    speechRecognizer = SpeechRecognizer.createSpeechRecognizer(MainActivity.this);
                    speechRecognizer.setRecognitionListener(new RecognitionListener() {
                        @Override public void onReadyForSpeech(Bundle params) {
                            emitJs("window.onTaraVedaSttState && window.onTaraVedaSttState('listening');");
                        }
                        @Override public void onBeginningOfSpeech() {}
                        @Override public void onRmsChanged(float rmsdB) {}
                        @Override public void onBufferReceived(byte[] buffer) {}
                        @Override public void onEndOfSpeech() {
                            emitJs("window.onTaraVedaSttState && window.onTaraVedaSttState('idle');");
                        }
                        @Override public void onError(int error) {
                            emitJs("window.onTaraVedaSttState && window.onTaraVedaSttState('idle');");
                        }
                        @Override public void onResults(Bundle results) {
                            ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                            if (matches != null && !matches.isEmpty()) {
                                String escaped = matches.get(0).replace("\\", "\\\\").replace("'", "\\'");
                                emitJs("window.onTaraVedaSpeechResult && window.onTaraVedaSpeechResult('" + escaped + "');");
                                emitJs("window.onTaraVedaSttResult && window.onTaraVedaSttResult('" + escaped + "');");
                            }
                            emitJs("window.onTaraVedaSttState && window.onTaraVedaSttState('idle');");
                        }
                        @Override public void onPartialResults(Bundle partialResults) {}
                        @Override public void onEvent(int eventType, Bundle params) {}
                    });
                }
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "hi-IN".equals(langTag) ? "hi-IN" : "en-IN");
                intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
                speechRecognizer.startListening(intent);
            });
        }

        @JavascriptInterface
        public void startVoiceInput(String langCode) {
            startListening(langCode);
        }

        @JavascriptInterface
        public void stopVoiceInput() {
            stopListening();
        }

        @JavascriptInterface
        public void stopListening() {
            runOnUiThread(() -> {
                if (speechRecognizer != null) {
                    speechRecognizer.stopListening();
                }
                emitJs("window.onTaraVedaSttState && window.onTaraVedaSttState('idle');");
            });
        }
    }

    @Override
    public void onDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        if (speechRecognizer != null) {
            speechRecognizer.destroy();
        }
        super.onDestroy();
    }
}
