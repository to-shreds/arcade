package com.familyarcade.platform;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import java.security.MessageDigest;
import java.util.Locale;

/** Arcade updates now go through the separate, signature-pinned APK Shelf. */
final class ApkUpdater {
    private static final String SHELF = "app.apkshelf.firetv";
    private static final String SIGNER = "fac7d2295ccb67ad1b9c0a8748c271d5eccd829ac0d17bf4ee10e63fb556cb14";
    private final MainActivity owner;
    private volatile boolean paused, closed;

    ApkUpdater(MainActivity activity) { owner = activity; }
    void close() { closed = true; }
    void setNetworkPaused(boolean value) { paused = value; }
    void onForeground(boolean foreground) { }
    boolean onActivityResult(int code) { return false; }
    void check() { /* Refresh Online checks web content only. */ }

    @SuppressWarnings("deprecation")
    void checkShelf() {
        if (closed || owner.isFinishing() || owner.isDestroyed()) return;
        if (paused) { owner.message("Disconnect Nearby before opening APK Shelf."); return; }
        try {
            PackageManager manager = owner.getPackageManager();
            boolean modern = Build.VERSION.SDK_INT >= 28;
            PackageInfo info = manager.getPackageInfo(SHELF,
                modern ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES);
            Signature[] signatures = modern
                ? (info.signingInfo == null ? null : info.signingInfo.getApkContentsSigners())
                : info.signatures;
            if (signatures == null || signatures.length != 1) throw new SecurityException();
            byte[] bytes = MessageDigest.getInstance("SHA-256").digest(signatures[0].toByteArray());
            StringBuilder digest = new StringBuilder();
            for (byte b : bytes) digest.append(String.format(Locale.ROOT, "%02x", b & 255));
            if (!SIGNER.equals(digest.toString())) throw new SecurityException();
            Intent intent = manager.getLaunchIntentForPackage(SHELF);
            if (intent == null) intent = manager.getLeanbackLaunchIntentForPackage(SHELF);
            if (intent == null || intent.getComponent() == null ||
                    !SHELF.equals(intent.getComponent().getPackageName())) throw new SecurityException();
            if (!paused && !closed) owner.startActivity(intent);
        } catch (PackageManager.NameNotFoundException missing) {
            owner.message("Install APK Shelf from your private To Shreds library first.");
        } catch (Exception failed) {
            owner.message("Could not open a verified copy of APK Shelf.");
        }
    }
}
