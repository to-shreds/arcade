package com.familyarcade.platform;
public final class ApkReleaseTest {
    static final String HASH = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    static void check(boolean value) { if (!value) throw new AssertionError(); }
    static void reject(long code, String name, String file, long size, String sha) {
        try { new ApkRelease(code, name, file, size, sha); }
        catch (IllegalArgumentException expected) { return; }
        throw new AssertionError("Invalid metadata accepted");
    }
    public static void main(String[] args) {
        ApkRelease update = new ApkRelease(2026112901, "2.5.0", "Arcade-v2.5.0.apk", 123456, HASH);
        check(update.newerThan(2026090101));
        check(!update.newerThan(2026112901));
        check(!update.newerThan(2026112902));
        check(update.matches(2026112901, "2.5.0", 123456, HASH));
        check(!update.matches(2026112900, "2.5.0", 123456, HASH));
        check(!update.matches(2026112901, "2.4.0", 123456, HASH));
        check(!update.matches(2026112901, "2.5.0", 123455, HASH));
        check(!update.matches(2026112901, "2.5.0", 123456, HASH.toUpperCase()));
        reject(0, "2.5.0", "Arcade-v2.5.0.apk", 123456, HASH);
        reject(2147483648L, "2.5.0", "Arcade-v2.5.0.apk", 123456, HASH);
        reject(2026112901, "../2.5.0", "Arcade-v../2.5.0.apk", 123456, HASH);
        reject(2026112901, "2.5.0", "https://example.com/Arcade-v2.5.0.apk", 123456, HASH);
        reject(2026112901, "2.5.0", "../Arcade-v2.5.0.apk", 123456, HASH);
        reject(2026112901, "2.5.0", "Arcade-v2.4.0.apk", 123456, HASH);
        reject(2026112901, "2.5.0", "Arcade-v2.5.0.apk", 0, HASH);
        reject(2026112901, "2.5.0", "Arcade-v2.5.0.apk", ApkRelease.MAX_SIZE + 1, HASH);
        reject(2026112901, "2.5.0", "Arcade-v2.5.0.apk", 123456, "bogus");
        ApkRelease shelf = ApkRelease.shelf("APK-Shelf-1.0.4.apk", 61995, "3f6a4517f920a3cf23d890801f08ecd02fbc0e81");
        check(shelf.shelf && shelf.name.equals("1.0.4") && shelf.appName().equals("APK Shelf"));
        check(ApkRelease.compareVersions("1.0.10", "1.0.9") > 0);
        check(ApkRelease.compareVersions("1.0.4", "1.0.4") == 0);
        check(ApkRelease.compareVersions("1.0.4", "2.0.0") < 0);
        for (String bad : new String[]{"APK-Shelf-1.0.4-test.apk", "APK-Shelf-../1.0.4.apk", "Arcade-v2.5.0.apk", "APK-Shelf-1.0.4.zip"}) {
            try { ApkRelease.shelf(bad, 61995, shelf.blobSha); }
            catch (IllegalArgumentException expected) { continue; }
            throw new AssertionError("Invalid Shelf file accepted");
        }
        System.out.println("25 Android release metadata checks passed");
    }
}
