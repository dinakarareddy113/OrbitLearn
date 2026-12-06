package com.orbitlearn.education;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Log;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import java.util.Locale;

public class MainActivity extends Activity {
    private static final String TAG = "OrbitLearnTTS";
    private static final int FILE_CHOOSER_REQUEST_CODE = 1001;
    private static final String APP_ASSET_ROOT = "file:///android_asset/www/";
    private WebView webView;
    private PlayBillingBridge playBilling;
    private ValueCallback<Uri[]> filePathCallback;
    private OnBackInvokedCallback webBackCallback;
    private boolean webBackCallbackRegistered = false;

    private TextToSpeech textToSpeech;
    private volatile boolean ttsReady = false;
    private String pendingSpeakText = null;
    private float pendingSpeakRate = 0.94f;
    private float pendingSpeakVolume = 1.0f;
    private String pendingSpeakId = null;

    @SuppressLint("SetJavaScriptEnabled") // The bundled web app needs JavaScript; only trusted URLs are loaded.
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        Window window = getWindow();
        window.setStatusBarColor(Color.rgb(245, 246, 251));
        window.setNavigationBarColor(-1);
        window.getDecorView().setSystemUiVisibility(8192);

        initNativeTextToSpeech();

        this.webView = new WebView(this);
        this.webView.setBackgroundColor(Color.rgb(245, 246, 251));
        this.webView.setVerticalScrollBarEnabled(true);
        this.webView.setHorizontalScrollBarEnabled(false);
        this.webView.setOverScrollMode(1);
        this.webView.setNestedScrollingEnabled(true);
        this.webView.setFocusable(true);
        this.webView.setFocusableInTouchMode(true);

        FrameLayout rootView = new FrameLayout(this);
        rootView.setBackgroundColor(Color.rgb(245, 246, 251));
        rootView.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Insets systemBars = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(systemBars.left, systemBars.top, systemBars.right, systemBars.bottom);
            } else {
                view.setPadding(
                        insets.getSystemWindowInsetLeft(),
                        insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(),
                        insets.getSystemWindowInsetBottom());
            }
            return insets.consumeSystemWindowInsets();
        });
        rootView.addView(this.webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(rootView);
        rootView.requestApplyInsets();

        WebSettings settings = this.webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setBuiltInZoomControls(false);
        settings.setSupportZoom(false);
        settings.setDisplayZoomControls(false);
        settings.setLoadWithOverviewMode(false);
        settings.setUseWideViewPort(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100);
        boolean isDebuggable = isDebuggableBuild();
        settings.setUserAgentString(settings.getUserAgentString() + " OrbitLearnAndroid/1.0"
                + (isDebuggable ? " OrbitLearnDebug" : ""));

        this.webView.addJavascriptInterface(new AndroidTtsBridge(), "OrbitAndroidTTS");
        this.playBilling = new PlayBillingBridge(this, this.webView, APP_ASSET_ROOT);
        this.webView.addJavascriptInterface(this.playBilling, PlayBillingBridge.JS_NAME);
        this.webView.setWebViewClient(new WebViewClient() {
            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                super.doUpdateVisitedHistory(view, url, isReload);
                updateBackCallback();
            }
        });
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            // Android 13+ delivers back gestures here instead of onBackPressed (always when targeting API 36).
            this.webBackCallback = () -> {
                if (this.webView != null && this.webView.canGoBack()) this.webView.goBack();
                updateBackCallback();
            };
        }
        this.webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), FILE_CHOOSER_REQUEST_CODE);
                    return true;
                } catch (ActivityNotFoundException exception) {
                    filePathCallback = null;
                    callback.onReceiveValue(null);
                    return false;
                }
            }
        });
        WebView.setWebContentsDebuggingEnabled(isDebuggable);

        String targetUrl = trustedUrlFromIntent(getIntent());
        this.webView.loadUrl(targetUrl != null ? targetUrl : APP_ASSET_ROOT + "index.html");
    }

    /** Intercept back only while the WebView has history, so the system back-to-home gesture still works. */
    private void updateBackCallback() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || webBackCallback == null) return;
        boolean wanted = webView != null && webView.canGoBack();
        if (wanted == webBackCallbackRegistered) return;
        OnBackInvokedDispatcher dispatcher = getOnBackInvokedDispatcher();
        if (wanted) {
            dispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, webBackCallback);
        } else {
            dispatcher.unregisterOnBackInvokedCallback(webBackCallback);
        }
        webBackCallbackRegistered = wanted;
    }

    private boolean isDebuggableBuild() {
        return (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    /**
     * The activity is exported, so any app can send it a "url" extra. Release builds only accept
     * pages from the bundled web app; debug builds accept any URL for preview tooling.
     */
    private String trustedUrlFromIntent(Intent intent) {
        String url = intent == null ? null : intent.getStringExtra("url");
        if (url == null) return null;
        if (isDebuggableBuild()) return url;
        if (url.startsWith(APP_ASSET_ROOT) && !url.contains("..")) return url;
        Log.w(TAG, "Ignored untrusted url extra.");
        return null;
    }

    private void initNativeTextToSpeech() {
        this.textToSpeech = new TextToSpeech(getApplicationContext(), status -> {
            if (status == TextToSpeech.SUCCESS && textToSpeech != null) {
                Locale indiaLocale = new Locale("en", "IN");
                int langRes = textToSpeech.setLanguage(indiaLocale);
                if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                    langRes = textToSpeech.setLanguage(Locale.UK);
                }
                if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                    textToSpeech.setLanguage(Locale.US);
                }
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build();
                textToSpeech.setAudioAttributes(attrs);
                textToSpeech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {
                        notifyWebTtsEvent("start", utteranceId);
                    }

                    @Override
                    public void onDone(String utteranceId) {
                        notifyWebTtsEvent("done", utteranceId);
                    }

                    @Override
                    public void onError(String utteranceId) {
                        notifyWebTtsEvent("error", utteranceId);
                    }
                });
                ttsReady = true;
                Log.i(TAG, "Native Android TextToSpeech initialized successfully.");

                if (pendingSpeakText != null) {
                    String txt = pendingSpeakText;
                    float rate = pendingSpeakRate;
                    float vol = pendingSpeakVolume;
                    String uid = pendingSpeakId;
                    pendingSpeakText = null;
                    speakInternal(txt, rate, vol, uid);
                }
            } else {
                Log.e(TAG, "Native Android TextToSpeech initialization failed with status: " + status);
            }
        });
    }

    private void notifyWebTtsEvent(String eventType, String utteranceId) {
        if (this.webView == null) return;
        final String safeId = utteranceId == null ? "" : utteranceId.replace("'", "\\'");
        final String js = "if (window.__orbitAndroidTtsEvent) { window.__orbitAndroidTtsEvent('" + eventType + "', '" + safeId + "'); }";
        runOnUiThread(() -> {
            if (this.webView != null) {
                this.webView.evaluateJavascript(js, null);
            }
        });
    }

    private void speakInternal(String text, float rate, float volume, String utteranceId) {
        if (textToSpeech == null || !ttsReady || text == null || text.trim().isEmpty()) return;
        float clampedRate = Math.max(0.6f, Math.min(1.5f, rate));
        float clampedVol = Math.max(0.0f, Math.min(1.0f, volume));
        textToSpeech.setSpeechRate(clampedRate);
        textToSpeech.setPitch(1.0f);
        Bundle params = new Bundle();
        params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, clampedVol);
        params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC);
        String id = (utteranceId == null || utteranceId.isEmpty())
                ? ("orbit_" + System.currentTimeMillis())
                : utteranceId;
        Log.i(TAG, "Speaking utterance [" + id + "] rate=" + clampedRate + " vol=" + clampedVol + " len=" + text.length());
        textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, params, id);
    }

    private class AndroidTtsBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public boolean isReady() {
            return ttsReady;
        }

        @JavascriptInterface
        public void speak(String text, float rate, float volume, String utteranceId) {
            runOnUiThread(() -> {
                if (ttsReady && textToSpeech != null) {
                    speakInternal(text, rate, volume, utteranceId);
                } else {
                    pendingSpeakText = text;
                    pendingSpeakRate = rate;
                    pendingSpeakVolume = volume;
                    pendingSpeakId = utteranceId;
                }
            });
        }

        @JavascriptInterface
        public void stop() {
            runOnUiThread(() -> {
                pendingSpeakText = null;
                if (textToSpeech != null) {
                    textToSpeech.stop();
                }
            });
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String targetUrl = trustedUrlFromIntent(intent);
        if (targetUrl != null && this.webView != null) {
            this.webView.loadUrl(targetUrl);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST_CODE) {
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(
                        resultCode == RESULT_OK ? WebChromeClient.FileChooserParams.parseResult(resultCode, data) : null);
                filePathCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onPause() {
        if (this.textToSpeech != null) {
            this.textToSpeech.stop();
        }
        super.onPause();
    }

    @SuppressLint("GestureBackNavigation") // Used below Android 13 only; see updateBackCallback for 13+.
    @Override
    public void onBackPressed() {
        if (this.webView != null && this.webView.canGoBack()) {
            this.webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && webBackCallbackRegistered) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(webBackCallback);
            webBackCallbackRegistered = false;
        }
        if (this.textToSpeech != null) {
            this.textToSpeech.stop();
            this.textToSpeech.shutdown();
            this.textToSpeech = null;
            this.ttsReady = false;
        }
        if (filePathCallback != null) {
            filePathCallback.onReceiveValue(null);
            filePathCallback = null;
        }
        if (this.playBilling != null) {
            this.playBilling.destroy();
            this.playBilling = null;
        }
        if (this.webView != null) {
            this.webView.destroy();
        }
        super.onDestroy();
    }
}
