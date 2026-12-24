package ir.tankhah.app;

import android.app.Activity;
import androidx.activity.ComponentActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import ir.cafebazaar.poolakey.Connection;
import ir.cafebazaar.poolakey.ConnectionState;
import ir.cafebazaar.poolakey.Payment;
import ir.cafebazaar.poolakey.callback.PurchaseCallback;
import ir.cafebazaar.poolakey.config.PaymentConfiguration;
import ir.cafebazaar.poolakey.config.SecurityCheck;
import ir.cafebazaar.poolakey.entity.PurchaseInfo;
import ir.cafebazaar.poolakey.entity.PurchaseState;
import ir.cafebazaar.poolakey.entity.SkuDetails;
import ir.cafebazaar.poolakey.request.PurchaseRequest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import kotlin.Unit;
import kotlin.jvm.functions.Function1;

@CapacitorPlugin(name = "TankhahBilling")
public class BillingPlugin extends Plugin {

  // کلید عمومی RSA از پیشخان کافه‌بازار: برنامه -> تب «پرداخت درون‌برنامه‌ای» -> RSA
  private static final String RSA_PUBLIC_KEY =
      "MIHNMA0GCSqGSIb3DQEBAQUAA4G7ADCBtwKBrwCTqGN3fYStf36HHMgRpO72puXGM+2OK5zxEUXnqZ0Z+xzEf0nrfMh2DR+bh2RTdSyYFVzSwEjO+BHPhE8cyx+PMKe6MloTFyD7kHr4YxmP8gByknmaEocDaNNnFsS3f452re1uY7QBKch/feSeN8sQ3VSWklpbvXbBnIUOrkj9DifIJ9DTzfSZcTBYxAdTOXoGzbgE3no8x9xgPlwHn9ngktjGCiYqMkskc238h+UCAwEAAQ==";

  // شناسه محصول‌های اشتراکی و محصول یک‌بارخرید (باید با پنل کافه‌بازار یکی باشد)
  private static final List<String> SUBSCRIPTION_IDS =
      Arrays.asList("tankhah_monthly", "tankhah_yearly");
  private static final List<String> LIFETIME_IDS = Arrays.asList("tankhah_lifetime");
  private static final String LIFETIME_PRODUCT_ID = "tankhah_lifetime";

  private Payment payment;
  private Connection connection;
  private PluginCall pendingCall;

  private boolean isConfigured() {
    return RSA_PUBLIC_KEY != null
        && !RSA_PUBLIC_KEY.trim().isEmpty()
        && !RSA_PUBLIC_KEY.startsWith("RSA_PUBLIC_KEY_PLACEHOLDER");
  }

  private Payment getPayment() {
    if (payment == null) {
      Activity activity = getActivity();
      SecurityCheck securityCheck = new SecurityCheck.Enable(RSA_PUBLIC_KEY);
      PaymentConfiguration config = new PaymentConfiguration(securityCheck);
      payment = new Payment(activity, config);
    }
    return payment;
  }

  private String errorText(Throwable t) {
    if (t == null) return "unknown";
    String msg = t.getMessage();
    return (msg == null || msg.trim().isEmpty()) ? t.getClass().getSimpleName() : msg;
  }

  private void ensureConnected(final Runnable onConnected, final java.util.function.Consumer<String> onError) {
    if (!isConfigured()) {
      onError.accept("billing_not_configured");
      return;
    }
    if (getActivity() == null) {
      onError.accept("no_activity");
      return;
    }
    if (connection != null && connection.getState() == ConnectionState.Connected.INSTANCE) {
      onConnected.run();
      return;
    }
    try {
      final boolean[] done = { false };
      connection = getPayment().connect(callback -> {
        callback.connectionSucceed(() -> {
          if (!done[0]) {
            done[0] = true;
            onConnected.run();
          }
          return Unit.INSTANCE;
        });
        callback.connectionFailed(t -> {
          if (!done[0]) {
            done[0] = true;
            onError.accept("bazaar_connection_failed: " + errorText(t));
          }
          return Unit.INSTANCE;
        });
        callback.disconnected(() -> Unit.INSTANCE);
        return Unit.INSTANCE;
      });
      if (connection != null && connection.getState() == ConnectionState.Connected.INSTANCE && !done[0]) {
        done[0] = true;
        onConnected.run();
      }
    } catch (Exception e) {
      onError.accept("bazaar_connection_failed: " + errorText(e));
    }
  }

  private static PurchaseInfo firstPurchased(List<PurchaseInfo> purchases) {
    if (purchases == null) return null;
    for (PurchaseInfo p : purchases) {
      if (p != null && p.getPurchaseState() == PurchaseState.PURCHASED) return p;
    }
    return null;
  }

  private static PurchaseInfo findProduct(List<PurchaseInfo> purchases, String productId) {
    if (purchases == null) return null;
    for (PurchaseInfo p : purchases) {
      if (p != null
          && p.getPurchaseState() == PurchaseState.PURCHASED
          && productId.equals(p.getProductId())) {
        return p;
      }
    }
    return null;
  }

  private JSObject statusObject(
      List<PurchaseInfo> subscriptions, List<PurchaseInfo> inAppPurchases, JSObject prices) {
    JSObject res = new JSObject();
    res.put("verified", true);
    res.put("configured", true);
    res.put("prices", prices);

    PurchaseInfo activeSub = firstPurchased(subscriptions);
    PurchaseInfo lifetime = findProduct(inAppPurchases, LIFETIME_PRODUCT_ID);
    res.put("lifetime", lifetime != null);

    PurchaseInfo active = lifetime != null ? lifetime : activeSub;
    if (active != null) {
      res.put("active", true);
      res.put("productId", active.getProductId());
      res.put("purchaseToken", active.getPurchaseToken());
      res.put("orderId", active.getOrderId());
      res.put("purchaseTime", active.getPurchaseTime());
    } else {
      res.put("active", false);
    }
    return res;
  }

  private static void putPrices(JSObject prices, List<SkuDetails> details) {
    if (details == null) return;
    for (SkuDetails d : details) {
      if (d == null) continue;
      String sku = d.getSku();
      String price = d.getPrice();
      if (sku != null && !sku.isEmpty() && price != null && !price.isEmpty()) {
        prices.put(sku, price);
      }
    }
  }

  private void fetchInAppPricesAndResolve(
      final PluginCall call,
      final Payment p,
      final List<PurchaseInfo> subscriptions,
      final List<PurchaseInfo> inAppPurchases,
      final JSObject prices) {
    try {
      p.getInAppSkuDetails(LIFETIME_IDS, cb -> {
        cb.getSkuDetailsSucceed(details -> {
          putPrices(prices, details);
          call.resolve(statusObject(subscriptions, inAppPurchases, prices));
          return Unit.INSTANCE;
        });
        cb.getSkuDetailsFailed(t -> {
          call.resolve(statusObject(subscriptions, inAppPurchases, prices));
          return Unit.INSTANCE;
        });
        return Unit.INSTANCE;
      });
    } catch (Exception e) {
      call.resolve(statusObject(subscriptions, inAppPurchases, prices));
    }
  }

  private void fetchPricesAndResolve(
      final PluginCall call,
      final Payment p,
      final List<PurchaseInfo> subscriptions,
      final List<PurchaseInfo> inAppPurchases) {
    final JSObject prices = new JSObject();
    try {
      p.getSubscriptionSkuDetails(SUBSCRIPTION_IDS, cb -> {
        cb.getSkuDetailsSucceed(details -> {
          putPrices(prices, details);
          fetchInAppPricesAndResolve(call, p, subscriptions, inAppPurchases, prices);
          return Unit.INSTANCE;
        });
        cb.getSkuDetailsFailed(t -> {
          fetchInAppPricesAndResolve(call, p, subscriptions, inAppPurchases, prices);
          return Unit.INSTANCE;
        });
        return Unit.INSTANCE;
      });
    } catch (Exception e) {
      fetchInAppPricesAndResolve(call, p, subscriptions, inAppPurchases, prices);
    }
  }

  @PluginMethod
  public void status(final PluginCall call) {
    ensureConnected(() -> {
      final Activity activity = getActivity();
      if (activity == null) {
        call.reject("no_activity", "no_activity");
        return;
      }
      activity.runOnUiThread(() -> {
        try {
          final Payment p = getPayment();
          p.getSubscribedProducts(subCb -> {
            subCb.querySucceed(subPurchases -> {
              try {
                p.getPurchasedProducts(inAppCb -> {
                  inAppCb.querySucceed(inAppPurchases -> {
                    fetchPricesAndResolve(call, p, subPurchases, inAppPurchases);
                    return Unit.INSTANCE;
                  });
                  inAppCb.queryFailed(t -> {
                    fetchPricesAndResolve(call, p, subPurchases, new ArrayList<>());
                    return Unit.INSTANCE;
                  });
                  return Unit.INSTANCE;
                });
              } catch (Exception e) {
                fetchPricesAndResolve(call, p, subPurchases, new ArrayList<>());
              }
              return Unit.INSTANCE;
            });
            subCb.queryFailed(t -> {
              call.reject(errorText(t), "bazaar_query_failed");
              return Unit.INSTANCE;
            });
            return Unit.INSTANCE;
          });
        } catch (Exception e) {
          call.reject(errorText(e), "bazaar_query_failed");
        }
      });
    }, code -> call.reject(code, code));
  }

  // خرید محصول اشتراکی (ماهانه / سالانه)
  @PluginMethod
  public void subscribe(final PluginCall call) {
    startPurchase(call, call.getString("productId"), true);
  }

  // خرید یک‌باره و کامل برنامه (محصول غیرمصرفی)
  @PluginMethod
  public void purchase(final PluginCall call) {
    startPurchase(call, call.getString("productId"), false);
  }

  private void startPurchase(final PluginCall call, final String productId, final boolean subscription) {
    if (productId == null || productId.trim().isEmpty()) {
      call.reject("product_required", "product_required");
      return;
    }
    if (pendingCall != null) {
      call.reject("busy", "busy");
      return;
    }
    pendingCall = call;
    ensureConnected(() -> {
      final Activity activity = getActivity();
      if (activity == null) {
        pendingCall = null;
        call.reject("no_activity", "no_activity");
        return;
      }
      activity.runOnUiThread(() -> {
        try {
          ComponentActivity comp = (ComponentActivity) activity;
          PurchaseRequest request =
              new PurchaseRequest(productId, "tankhah-" + System.currentTimeMillis(), null);
          Function1<PurchaseCallback, Unit> cb = pc -> {
            pc.purchaseSucceed(info -> {
              PluginCall c = pendingCall;
              pendingCall = null;
              if (c != null) {
                JSObject res = new JSObject();
                res.put("ok", true);
                res.put("active", true);
                res.put("lifetime", !subscription);
                res.put("productId", info.getProductId());
                res.put("purchaseToken", info.getPurchaseToken());
                res.put("orderId", info.getOrderId());
                res.put("purchaseTime", info.getPurchaseTime());
                c.resolve(res);
              }
              return Unit.INSTANCE;
            });
            pc.purchaseCanceled(() -> {
              PluginCall c = pendingCall;
              pendingCall = null;
              if (c != null) c.reject("canceled", "canceled");
              return Unit.INSTANCE;
            });
            pc.purchaseFailed(t -> {
              PluginCall c = pendingCall;
              pendingCall = null;
              if (c != null) c.reject(errorText(t), "purchase_failed");
              return Unit.INSTANCE;
            });
            pc.failedToBeginFlow(t -> {
              PluginCall c = pendingCall;
              pendingCall = null;
              if (c != null) c.reject(errorText(t), "purchase_begin_failed");
              return Unit.INSTANCE;
            });
            pc.purchaseFlowBegan(() -> Unit.INSTANCE);
            return Unit.INSTANCE;
          };
          if (subscription) {
            getPayment().subscribeProduct(comp.getActivityResultRegistry(), request, cb);
          } else {
            getPayment().purchaseProduct(comp.getActivityResultRegistry(), request, cb);
          }
        } catch (Exception e) {
          pendingCall = null;
          call.reject(errorText(e), "purchase_failed");
        }
      });
    }, code -> {
      pendingCall = null;
      call.reject(code, code);
    });
  }

  @Override
  protected void handleOnDestroy() {
    try {
      if (connection != null) connection.disconnect();
    } catch (Exception e) {
      // ignore
    }
    connection = null;
    payment = null;
    pendingCall = null;
    super.handleOnDestroy();
  }
}
