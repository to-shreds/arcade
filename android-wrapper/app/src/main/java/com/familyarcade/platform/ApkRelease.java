package com.familyarcade.platform;

/** Pure metadata validation, also exercised by JVM tests. */
final class ApkRelease {
    static final long MAX_SIZE = 50L * 1024 * 1024;
    final int code;
    final String name, file, sha256;
    final long size;
    final boolean shelf;
    final String blobSha;

    ApkRelease(long code, String name, String file, long size, String sha256) {
        if (code <= 0 || code > Integer.MAX_VALUE || name == null ||
            !name.matches("[0-9]{1,5}\\.[0-9]{1,5}\\.[0-9]{1,5}") ||
            !("Arcade-v" + name + ".apk").equals(file) ||
            size <= 0 || size > MAX_SIZE || sha256 == null || !sha256.matches("[0-9a-f]{64}")) {
            throw new IllegalArgumentException("Invalid Android release metadata");
        }
        this.code = (int) code;
        this.name = name;
        this.file = file;
        this.size = size;
        this.sha256 = sha256;
        this.shelf = false;
        this.blobSha = null;
    }

    private ApkRelease(String name, String file, long size, String blobSha) {
        if (!validVersion(name) || !("APK-Shelf-" + name + ".apk").equals(file) ||
            size <= 0 || size > MAX_SIZE || blobSha == null || !blobSha.matches("[0-9a-f]{40}")) {
            throw new IllegalArgumentException("Invalid APK Shelf release metadata");
        }
        this.code = -1;
        this.name = name;
        this.file = file;
        this.size = size;
        this.sha256 = null;
        this.blobSha = blobSha;
        this.shelf = true;
    }

    static ApkRelease shelf(String file, long size, String blobSha) {
        if (file == null || !file.startsWith("APK-Shelf-") || !file.endsWith(".apk")) {
            throw new IllegalArgumentException("Not an APK Shelf file");
        }
        return new ApkRelease(file.substring(10, file.length() - 4), file, size, blobSha);
    }

    static boolean validVersion(String name) {
        return name != null && name.matches("[0-9]{1,5}\\.[0-9]{1,5}\\.[0-9]{1,5}");
    }

    static int compareVersions(String a, String b) {
        if (!validVersion(a) || !validVersion(b)) throw new IllegalArgumentException("Invalid version");
        String[] left = a.split("\\."), right = b.split("\\.");
        for (int i = 0; i < 3; i++) {
            int order = Integer.compare(Integer.parseInt(left[i]), Integer.parseInt(right[i]));
            if (order != 0) return order;
        }
        return 0;
    }

    String appName() { return shelf ? "APK Shelf" : "Arcade"; }

    boolean newerThan(long installedCode) { return code > installedCode; }
    boolean matches(long archiveCode, String archiveName, long bytes, String hash) {
        return code == archiveCode && name.equals(archiveName) && size == bytes && sha256.equals(hash);
    }
}
