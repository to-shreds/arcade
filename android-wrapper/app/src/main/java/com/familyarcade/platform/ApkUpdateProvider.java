package com.familyarcade.platform;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Shares only the verified APK with Android's installer via a temporary URI grant. */
public final class ApkUpdateProvider extends ContentProvider {
    static final Uri URI = Uri.parse("content://com.familyarcade.platform.apkupdate/update.apk");
    static File verifiedFile(Context context) {
        return new File(context.getFilesDir(), "apk-update/verified.apk");
    }
    private File requireFile(Uri uri) {
        if (!URI.equals(uri) || getContext() == null) throw new IllegalArgumentException("Unknown APK URI");
        return verifiedFile(getContext());
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) {
        requireFile(uri);
        return "application/vnd.android.package-archive";
    }
    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        File file = requireFile(uri);
        if (!"r".equals(mode) || !file.isFile()) throw new FileNotFoundException("Verified APK not available");
        return ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri uri, String[] projection, String selection, String[] args, String order) {
        File file = requireFile(uri);
        String[] columns = projection == null ? new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE} : projection;
        MatrixCursor cursor = new MatrixCursor(columns);
        if (file.isFile()) {
            Object[] values = new Object[columns.length];
            for (int i = 0; i < columns.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(columns[i])) values[i] = "Arcade-update.apk";
                else if (OpenableColumns.SIZE.equals(columns[i])) values[i] = file.length();
            }
            cursor.addRow(values);
        }
        return cursor;
    }
    @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues values, String where, String[] args) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String where, String[] args) { throw new UnsupportedOperationException(); }
}
