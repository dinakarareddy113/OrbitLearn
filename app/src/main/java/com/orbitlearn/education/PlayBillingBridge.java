package com.orbitlearn.education;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.Collections;
import java.util.List;

/**
 * Google Play Billing for OrbitLearn Pro, exposed to the bundled web app as window.OrbitAndroidBilling.
 *
 * The app never decides who has Pro: it only buys the subscription and hands the purchase token to the
 * web app, which sends it to the server (orbitBilling /play/verify). The server checks the purchase with
 * Google, checks it belongs to the signed-in student, and acknowledges it.
 *
 * Results go back to the page as window.__orbitPlayBillingEvent(jsonString) with a "type" of
 * purchased, pending, cancelled, error or restored.
 */
final class PlayBillingBridge implements PurchasesUpdatedListener {
    static final String JS_NAME = "OrbitAndroidBilling";
    private static final String TAG = "OrbitLearnBilling";
    private static final String PRODUCT_ID = "orbit_pro_monthly";

    private final Activity activity;
    private final WebView webView;
    private final String trustedPagePrefix;
    private final BillingClient billingClient;
    private ProductDetails productDetails;

    PlayBillingBridge(Activity activity, WebView webView, String trustedPagePrefix) {
        this.activity = activity;
        this.webView = webView;
        this.trustedPagePrefix = trustedPagePrefix;
        this.billingClient = BillingClient.newBuilder(activity)
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .enableAutoServiceReconnection()
                .build();
    }

    void destroy() {
        billingClient.endConnection();
    }

    // ---------- called from the web app (JavaBridge thread) ----------

    @JavascriptInterface
    public boolean isAvailable() {
        return true;
    }

    /** Opens Google Play's purchase sheet. accountId is the server's playAccountId for this student. */
    @JavascriptInterface
    public void purchase(String accountId) {
        activity.runOnUiThread(() -> {
            if (!isTrustedPage()) return;
            if (accountId == null || !accountId.matches("[a-f0-9]{64}")) {
                emitError("Please sign in again before subscribing.", -1);
                return;
            }
            withConnection(() -> withProductDetails(details -> launchPurchase(details, accountId)));
        });
    }

    /** Reports this Play account's current OrbitLearn Pro purchases, so the server can (re)link them. */
    @JavascriptInterface
    public void restore() {
        activity.runOnUiThread(() -> {
            if (!isTrustedPage()) return;
            withConnection(() -> billingClient.queryPurchasesAsync(
                    QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(),
                    (result, purchases) -> {
                        if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                            emitError(readable(result), result.getResponseCode());
                            return;
                        }
                        JSONArray list = new JSONArray();
                        for (Purchase purchase : purchases) {
                            if (purchase.getProducts().contains(PRODUCT_ID)
                                    && purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                                list.put(purchaseJson(purchase));
                            }
                        }
                        emit(event("restored").putSafe("purchases", list));
                    }));
        });
    }

    /** Google Play's own screen for this subscription (change payment method, cancel). */
    @JavascriptInterface
    public void manage() {
        activity.runOnUiThread(() -> {
            Uri uri = Uri.parse("https://play.google.com/store/account/subscriptions?sku=" + PRODUCT_ID
                    + "&package=" + activity.getPackageName());
            try {
                activity.startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (ActivityNotFoundException exception) {
                emitError("Open Google Play → Payments & subscriptions to manage OrbitLearn Pro.", -1);
            }
        });
    }

    // ---------- Play Billing ----------

    @Override
    public void onPurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        int code = result.getResponseCode();
        if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
            emit(event("cancelled"));
            return;
        }
        if (code != BillingClient.BillingResponseCode.OK && code != BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            emitError(readable(result), code);
            return;
        }
        if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED || purchases == null) {
            restore(); // Already subscribed on this Play account: let the server link it.
            return;
        }
        for (Purchase purchase : purchases) {
            if (!purchase.getProducts().contains(PRODUCT_ID)) continue;
            if (purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                emit(event("purchased").putSafe("purchase", purchaseJson(purchase)));
            } else if (purchase.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                emit(event("pending"));
            }
        }
    }

    private void withConnection(Runnable action) {
        if (billingClient.isReady()) {
            action.run();
            return;
        }
        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(BillingResult result) {
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    activity.runOnUiThread(action);
                } else {
                    emitError(readable(result), result.getResponseCode());
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                Log.w(TAG, "Play Billing disconnected; the client reconnects on the next call.");
            }
        });
    }

    private interface DetailsCallback {
        void run(ProductDetails details);
    }

    private void withProductDetails(DetailsCallback callback) {
        if (productDetails != null) {
            callback.run(productDetails);
            return;
        }
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(Collections.singletonList(QueryProductDetailsParams.Product.newBuilder()
                        .setProductId(PRODUCT_ID)
                        .setProductType(BillingClient.ProductType.SUBS)
                        .build()))
                .build();
        billingClient.queryProductDetailsAsync(params, (result, queryResult) -> {
            List<ProductDetails> list = queryResult.getProductDetailsList();
            if (result.getResponseCode() != BillingClient.BillingResponseCode.OK || list.isEmpty()) {
                emitError(result.getResponseCode() == BillingClient.BillingResponseCode.OK
                        ? "OrbitLearn Pro isn't available from Google Play for this app yet."
                        : readable(result), result.getResponseCode());
                return;
            }
            productDetails = list.get(0);
            activity.runOnUiThread(() -> callback.run(productDetails));
        });
    }

    private void launchPurchase(ProductDetails details, String accountId) {
        List<ProductDetails.SubscriptionOfferDetails> offers = details.getSubscriptionOfferDetails();
        if (offers == null || offers.isEmpty()) {
            emitError("OrbitLearn Pro isn't available from Google Play for this app yet.", -1);
            return;
        }
        // The monthly base plan (an entry without an offer id). The free Launch Pass is granted by the
        // server, not by a Play free-trial offer.
        ProductDetails.SubscriptionOfferDetails offer = offers.get(0);
        for (ProductDetails.SubscriptionOfferDetails candidate : offers) {
            if (candidate.getOfferId() == null) {
                offer = candidate;
                break;
            }
        }
        BillingFlowParams flow = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(
                        BillingFlowParams.ProductDetailsParams.newBuilder()
                                .setProductDetails(details)
                                .setOfferToken(offer.getOfferToken())
                                .build()))
                .setObfuscatedAccountId(accountId)
                .build();
        BillingResult result = billingClient.launchBillingFlow(activity, flow);
        if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
            emitError(readable(result), result.getResponseCode());
        }
    }

    // ---------- page messaging ----------

    private boolean isTrustedPage() {
        String url = webView.getUrl();
        boolean trusted = url != null && url.startsWith(trustedPagePrefix);
        if (!trusted) Log.w(TAG, "Ignored a billing call from a page outside the bundled app.");
        return trusted;
    }

    private static JSONObject purchaseJson(Purchase purchase) {
        JSONObject json = new JSONObject();
        try {
            json.put("purchaseToken", purchase.getPurchaseToken());
            json.put("productId", PRODUCT_ID);
            json.put("acknowledged", purchase.isAcknowledged());
        } catch (JSONException ignored) {
            // Only strings and booleans: cannot fail.
        }
        return json;
    }

    private static String readable(BillingResult result) {
        switch (result.getResponseCode()) {
            case BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE:
            case BillingClient.BillingResponseCode.SERVICE_DISCONNECTED:
            case BillingClient.BillingResponseCode.NETWORK_ERROR:
                return "Couldn't reach Google Play. Check your connection and try again.";
            case BillingClient.BillingResponseCode.BILLING_UNAVAILABLE:
                return "Google Play billing isn't available on this device or account.";
            case BillingClient.BillingResponseCode.ITEM_UNAVAILABLE:
            case BillingClient.BillingResponseCode.DEVELOPER_ERROR:
                return "OrbitLearn Pro isn't available from Google Play for this app yet.";
            default:
                return "Google Play couldn't complete the purchase. Please try again.";
        }
    }

    private static final class Event extends JSONObject {
        Event putSafe(String key, Object value) {
            try {
                put(key, value);
            } catch (JSONException ignored) {
                // Keys are constants.
            }
            return this;
        }
    }

    private static Event event(String type) {
        return new Event().putSafe("type", type);
    }

    private void emitError(String message, int code) {
        emit(event("error").putSafe("message", message).putSafe("code", code));
    }

    private void emit(JSONObject event) {
        // The event is passed as one quoted JSON string, so nothing in it can run as script.
        String js = "window.__orbitPlayBillingEvent && window.__orbitPlayBillingEvent("
                + JSONObject.quote(event.toString()) + ")";
        activity.runOnUiThread(() -> {
            if (isTrustedPage()) webView.evaluateJavascript(js, null);
        });
    }
}
