# OrbitLearn release rules (used only if minifyEnabled is turned on).
# Keep the JavaScript bridge methods called from the web app.
-keepclassmembers class com.orbitlearn.education.MainActivity$AndroidTtsBridge {
    @android.webkit.JavascriptInterface <methods>;
}
