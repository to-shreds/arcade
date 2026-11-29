package com.familyarcade.platform;

/** Pure metadata validation, also exercised by JVM tests. */
final class ApkRelease {
    static final long MAX_SIZE = 50L * 1024 * 1024;
    final int code;
    final String name, file, sha256;
    final long size;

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
    }

    boolean newerThan(long installedCode) { return code > installedCode; }
    boolean matches(long archiveCode, String archiveName, long bytes, String hash) {
        return code == archiveCode && name.equals(archiveName) && size == bytes && sha256.equals(hash);
    }
}
