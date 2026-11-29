package com.familyarcade.platform;

import android.app.AlertDialog;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import org.json.JSONObject;
import org.json.JSONArray;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;

/** Explicit-consent updates from this repository only. Never replaces the games archive. */
final class ApkUpdater {
    private static final String BASE = "https://raw.githubusercontent.com/to-shreds/arcade/main/releases/";
    private static final String SHELF_BASE = "https://raw.githubusercontent.com/to-shreds/apks/main/";
    private static final String SHELF_LIST = "https://api.github.com/repos/to-shreds/apks/contents?ref=main";
    private static final String SHELF_PACKAGE = "app.apkshelf.firetv";
    // APK Shelf 1.0.4 production signing identity from its canonical handoff.
    private static final String SHELF_SIGNER = "fac7d2295ccb67ad1b9c0a8748c271d5eccd829ac0d17bf4ee10e63fb556cb14";
    private static final int UNKNOWN_SOURCES = 53;
    private static final int INSTALL_APK = 54;
    private final MainActivity owner;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Object network = new Object();
    private HttpsURLConnection connection;
    private boolean paused, closed;
    private long epoch;
    // UI-thread state
    private boolean busy, foreground, installing, waitingPermission, permissionReturn, readyToInstall;
    private AlertDialog dialog;
    private ApkRelease verified, offer;
    private long offerEpoch, verifiedEpoch;

    ApkUpdater(MainActivity owner) { this.owner = owner; }

    private boolean allowed(long token) {
        synchronized (network) { return !closed && !paused && epoch == token; }
    }

    private long token() {
        synchronized (network) { return !closed && !paused ? epoch : -1; }
    }

    void setNetworkPaused(boolean value) {
        synchronized (network) {
            if (closed || paused == value) return;
            paused = value;
            epoch++;
            if (value && connection != null) connection.disconnect();
        }
        if (value) owner.runOnUiThread(() -> {
            offer = null;
            verified = null;
            readyToInstall = false;
            if (dialog != null) dialog.dismiss();
        });
    }

    void close() {
        synchronized (network) {
            closed = true;
            epoch++;
            if (connection != null) connection.disconnect();
        }
        worker.shutdownNow();
        if (dialog != null) dialog.dismiss();
    }

    void onForeground(boolean value) {
        foreground = value;
        if (!value) return;
        if (permissionReturn) {
            permissionReturn = false;
            if (Build.VERSION.SDK_INT >= 26 && owner.getPackageManager().canRequestPackageInstalls()) installVerified();
            else owner.message("Installation permission was not enabled. Refresh to try again.");
        } else if (readyToInstall) installVerified();
        showOffer();
    }

    private boolean visible() { return foreground && !owner.isFinishing() && !owner.isDestroyed(); }

    void check() { check(false); }
    void checkShelf() { check(true); }

    private void check(boolean shelf) {
        final long request = token();
        if (request < 0) {
            if (shelf) owner.message("Disconnect Nearby before checking for APK Shelf.");
            return;
        }
        if (busy || installing || waitingPermission || dialog != null) {
            if (shelf) owner.message("An app update is already in progress.");
            return;
        }
        if (shelf) owner.message("Checking for APK Shelf...");
        busy = true;
        readyToInstall = false;
        verified = null;
        worker.execute(() -> {
            ApkRelease found = null;
            boolean failed = false;
            try {
                if (shelf) {
                    JSONArray entries = new JSONArray(readText(SHELF_LIST, request, 1024 * 1024));
                    for (int i = 0; i < entries.length(); i++) {
                        JSONObject entry = entries.optJSONObject(i);
                        if (entry == null || !"file".equals(entry.optString("type"))) continue;
                        String file = entry.optString("name");
                        if (!file.equals(entry.optString("path"))) continue;
                        ApkRelease candidate;
                        try { candidate = ApkRelease.shelf(file, entry.optLong("size", -1), entry.optString("sha")); }
                        catch (IllegalArgumentException invalid) { continue; }
                        if (found == null || ApkRelease.compareVersions(candidate.name, found.name) > 0) found = candidate;
                    }
                    if (found == null) throw new IOException("No valid APK Shelf release in repository root");
                    PackageInfo current = installedShelf();
                    if (current != null) {
                        if (!hasShelfSigner(current)) throw new IOException("Installed APK Shelf has a different signature");
                        if (ApkRelease.compareVersions(found.name, current.versionName) <= 0) found = null;
                    }
                } else {
                    JSONObject json = new JSONObject(readText(BASE + "android-latest.json", request, 8192));
                    ApkRelease release = new ApkRelease(json.getLong("versionCode"), json.getString("versionName"),
                        json.getString("file"), json.getLong("size"), json.getString("sha256"));
                    if (release.newerThan(version(installed()))) found = release;
                }
            } catch (Exception error) {
                // Game refresh still works offline, without update metadata, or on network error.
                Log.i("Arcade", "APK update check unavailable", error);
                found = null;
                failed = true;
            }
            final ApkRelease result = found;
            final boolean checkFailed = failed;
            owner.runOnUiThread(() -> {
                busy = false;
                if (result != null && allowed(request)) {
                    offer = result;
                    offerEpoch = request;
                    showOffer();
                } else if (shelf && allowed(request) && visible()) {
                    owner.message(checkFailed ? "Could not check APK Shelf. Try again online." : "APK Shelf is up to date.");
                }
            });
        });
    }

    private void showOffer() {
        if (!visible() || busy || installing || waitingPermission || offer == null || dialog != null) return;
        final ApkRelease release = offer;
        final long request = offerEpoch;
        offer = null;
        if (!allowed(request)) return;
        AlertDialog shown = new AlertDialog.Builder(owner)
            .setTitle(release.appName() + " " + release.name)
            .setMessage(release.shelf ? "The latest APK Shelf is available from your GitHub APK library. Download and install it?" :
                "Arcade " + release.name + " is available. Install it over this version to keep your games and settings.")
            .setPositiveButton("Download & Install", (d, which) -> download(release, request))
            .setNegativeButton("Later", null).create();
        dialog = shown;
        shown.setOnDismissListener(d -> { if (dialog == shown) dialog = null; });
        shown.show();
    }

    private void download(ApkRelease release, long request) {
        if (!allowed(request) || busy || installing || waitingPermission) return;
        busy = true;
        owner.message("Downloading " + release.appName() + " " + release.name + "...");
        worker.execute(() -> {
            String failure = null;
            File output = ApkUpdateProvider.verifiedFile(owner);
            File folder = output.getParentFile();
            File stage = null;
            try {
                if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("Cannot create update folder");
                stage = File.createTempFile("download-", ".apk", folder);
                MessageDigest digest = MessageDigest.getInstance(release.shelf ? "SHA-1" : "SHA-256");
                // GitHub's contents API SHA is the hash of the Git blob header plus its bytes.
                if (release.shelf) digest.update(("blob " + release.size + (char) 0).getBytes(StandardCharsets.UTF_8));
                long bytes = 0;
                HttpsURLConnection http = open((release.shelf ? SHELF_BASE : BASE) + release.file, request);
                try (InputStream input = response(http, request); FileOutputStream out = new FileOutputStream(stage)) {
                    byte[] buffer = new byte[32768];
                    int count;
                    while ((count = input.read(buffer)) != -1) {
                        ensureAllowed(request);
                        bytes += count;
                        if (bytes > release.size) throw new IOException("Unexpected APK size");
                        digest.update(buffer, 0, count);
                        out.write(buffer, 0, count);
                    }
                    out.getFD().sync();
                } finally { release(http); }
                String hash = hex(digest.digest());
                if (bytes != release.size || (release.shelf ? !release.blobSha.equals(hash) : !release.sha256.equals(hash))) {
                    throw new IOException("APK integrity check failed");
                }
                PackageInfo candidate = owner.getPackageManager().getPackageArchiveInfo(stage.getAbsolutePath(), signatureFlags());
                if (release.shelf) {
                    PackageInfo current = installedShelf();
                    if (candidate == null || !SHELF_PACKAGE.equals(candidate.packageName) ||
                        !release.name.equals(candidate.versionName) || version(candidate) <= 0 || !hasShelfSigner(candidate) ||
                        (current != null && (!sameSigners(current, candidate) || version(candidate) <= version(current)))) {
                        throw new IOException("APK Shelf package, version or production signer does not match");
                    }
                } else {
                    PackageInfo current = installed();
                    if (candidate == null || !owner.getPackageName().equals(candidate.packageName) ||
                        !release.newerThan(version(current)) ||
                        !release.matches(version(candidate), candidate.versionName, bytes, hash) ||
                        !sameSigners(current, candidate)) throw new IOException("APK package, version or signature does not match");
                }
                synchronized (network) {
                    ensureAllowed(request);
                    if (!stage.renameTo(output)) throw new IOException("Cannot save verified APK");
                }
            } catch (Exception error) {
                Log.w("Arcade", "APK update rejected", error);
                failure = release.appName() + " could not be verified or downloaded. Try again.";
            } finally { if (stage != null && stage.exists()) stage.delete(); }
            final String error = failure;
            owner.runOnUiThread(() -> {
                busy = false;
                if (!allowed(request)) return;
                if (error != null) { if (visible()) owner.message(error); return; }
                verified = release;
                verifiedEpoch = request;
                readyToInstall = true;
                if (visible()) installVerified();
            });
        });
    }

    private void installVerified() {
        readyToInstall = false;
        if (verified == null || installing || waitingPermission || !allowed(verifiedEpoch) || !visible()) return;
        if (!owner.prepareApkInstall()) return;
        try {
            if (Build.VERSION.SDK_INT >= 26 && !owner.getPackageManager().canRequestPackageInstalls()) {
                waitingPermission = true;
                owner.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + owner.getPackageName())), UNKNOWN_SOURCES);
                return;
            }
            Uri uri = ApkUpdateProvider.URI;
            Intent intent = new Intent(Intent.ACTION_INSTALL_PACKAGE);
            intent.setData(uri);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.setClipData(ClipData.newRawUri("Arcade update", uri));
            intent.putExtra(Intent.EXTRA_RETURN_RESULT, true);
            installing = true;
            owner.startActivityForResult(intent, INSTALL_APK);
        } catch (RuntimeException error) {
            installing = false;
            waitingPermission = false;
            Log.w("Arcade", "Android installer could not open", error);
            owner.message("Android could not open the app installer. Refresh to try again.");
        }
    }

    boolean onActivityResult(int code) {
        if (code == UNKNOWN_SOURCES) {
            waitingPermission = false;
            permissionReturn = true;
            return true;
        }
        if (code == INSTALL_APK) {
            installing = false;
            verified = null;
            owner.revokeUriPermission(ApkUpdateProvider.URI, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            return true;
        }
        return false;
    }

    private PackageInfo installed() throws PackageManager.NameNotFoundException {
        return owner.getPackageManager().getPackageInfo(owner.getPackageName(), signatureFlags());
    }
    private PackageInfo installedShelf() {
        try { return owner.getPackageManager().getPackageInfo(SHELF_PACKAGE, signatureFlags()); }
        catch (PackageManager.NameNotFoundException notInstalled) { return null; }
    }
    private static boolean hasShelfSigner(PackageInfo info) throws java.security.NoSuchAlgorithmException {
        Signature[] certificates = signers(info);
        return certificates != null && certificates.length == 1 &&
            SHELF_SIGNER.equals(hex(MessageDigest.getInstance("SHA-256").digest(certificates[0].toByteArray())));
    }
    private static int signatureFlags() {
        return Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
    }
    private static long version(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
    }
    private static Signature[] signers(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? (info.signingInfo == null ? null : info.signingInfo.getApkContentsSigners()) : info.signatures;
    }
    private static boolean sameSigners(PackageInfo left, PackageInfo right) {
        Signature[] a = signers(left), b = signers(right);
        return a != null && b != null && a.length > 0 && a.length == b.length &&
            new HashSet<>(Arrays.asList(a)).equals(new HashSet<>(Arrays.asList(b)));
    }
    private void ensureAllowed(long request) throws IOException {
        if (!allowed(request)) throw new IOException("Update networking paused");
    }
    private String readText(String url, long request, int limit) throws IOException {
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        HttpsURLConnection http = open(url, request);
        try (InputStream input = response(http, request)) {
            byte[] buffer = new byte[2048];
            int count;
            while ((count = input.read(buffer)) != -1) {
                ensureAllowed(request);
                if (data.size() + count > limit) throw new IOException("Release metadata too large");
                data.write(buffer, 0, count);
            }
        } finally { release(http); }
        return new String(data.toByteArray(), StandardCharsets.UTF_8);
    }

    private HttpsURLConnection open(String url, long request) throws IOException {
        // Every caller supplies either a fixed URL or an exact validated filename.
        HttpsURLConnection http = (HttpsURLConnection) new URL(url).openConnection();
        http.setRequestProperty("User-Agent", "FamilyArcade-Android/2.5.0");
        http.setInstanceFollowRedirects(false);
        http.setConnectTimeout(10000);
        http.setReadTimeout(15000);
        http.setUseCaches(false);
        http.setRequestProperty("Cache-Control", "no-cache");
        synchronized (network) {
            ensureAllowed(request);
            connection = http;
        }
        return http;
    }
    private InputStream response(HttpsURLConnection http, long request) throws IOException {
        ensureAllowed(request);
        if (http.getResponseCode() != 200) throw new IOException("Update not available");
        ensureAllowed(request);
        return http.getInputStream();
    }
    private void release(HttpsURLConnection http) {
        http.disconnect();
        synchronized (network) { if (connection == http) connection = null; }
    }
    private static String hex(byte[] bytes) {
        StringBuilder result = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) {
            int n = value & 255;
            result.append(Character.forDigit(n >>> 4, 16)).append(Character.forDigit(n & 15, 16));
        }
        return result.toString();
    }
}
