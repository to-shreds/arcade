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
        System.out.println("17 Android release metadata checks passed");
    }
}
