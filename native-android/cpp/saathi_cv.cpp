#include <jni.h>
#include <android/bitmap.h>
#include <cmath>
#include <cstdint>
#include <algorithm>

static inline int absDiff3(const uint8_t* a, const uint8_t* b) {
    return std::abs((int)a[0] - (int)b[0]) +
           std::abs((int)a[1] - (int)b[1]) +
           std::abs((int)a[2] - (int)b[2]);
}

extern "C" JNIEXPORT jfloat JNICALL
Java___JNI_PKG___NativeCv_frameDiffPercent(
        JNIEnv* env, jclass, jobject prevBmp, jobject currBmp, jint step) {
    if (!prevBmp || !currBmp) return -1.0f;
    AndroidBitmapInfo i1, i2;
    if (AndroidBitmap_getInfo(env, prevBmp, &i1) != ANDROID_BITMAP_RESULT_SUCCESS) return -1.0f;
    if (AndroidBitmap_getInfo(env, currBmp, &i2) != ANDROID_BITMAP_RESULT_SUCCESS) return -1.0f;
    if (i1.format != ANDROID_BITMAP_FORMAT_RGBA_8888 || i2.format != ANDROID_BITMAP_FORMAT_RGBA_8888) return -1.0f;
    if (i1.width != i2.width || i1.height != i2.height) return 100.0f;

    uint8_t* p1 = nullptr;
    uint8_t* p2 = nullptr;
    if (AndroidBitmap_lockPixels(env, prevBmp, (void**)&p1) != ANDROID_BITMAP_RESULT_SUCCESS) return -1.0f;
    if (AndroidBitmap_lockPixels(env, currBmp, (void**)&p2) != ANDROID_BITMAP_RESULT_SUCCESS) {
        AndroidBitmap_unlockPixels(env, prevBmp);
        return -1.0f;
    }

    int s = std::max(1, (int)step);
    long changed = 0, total = 0;
    for (uint32_t y = 0; y < i1.height; y += s) {
        const uint8_t* r1 = p1 + y * i1.stride;
        const uint8_t* r2 = p2 + y * i2.stride;
        for (uint32_t x = 0; x < i1.width; x += s) {
            if (absDiff3(r1 + x * 4, r2 + x * 4) > 36) changed++;
            total++;
        }
    }
    AndroidBitmap_unlockPixels(env, prevBmp);
    AndroidBitmap_unlockPixels(env, currBmp);
    return total > 0 ? (100.0f * changed / total) : 0.0f;
}

extern "C" JNIEXPORT jintArray JNICALL
Java___JNI_PKG___NativeCv_detectMotionBox(
        JNIEnv* env, jclass, jobject prevBmp, jobject currBmp, jint step, jint thresh) {
    jint out[5] = {0, 0, 0, 0, 0};
    jintArray res = env->NewIntArray(5);
    if (!prevBmp || !currBmp) { env->SetIntArrayRegion(res, 0, 5, out); return res; }
    AndroidBitmapInfo i1, i2;
    if (AndroidBitmap_getInfo(env, prevBmp, &i1) != ANDROID_BITMAP_RESULT_SUCCESS ||
        AndroidBitmap_getInfo(env, currBmp, &i2) != ANDROID_BITMAP_RESULT_SUCCESS ||
        i1.format != ANDROID_BITMAP_FORMAT_RGBA_8888 || i2.format != ANDROID_BITMAP_FORMAT_RGBA_8888 ||
        i1.width != i2.width || i1.height != i2.height) {
        env->SetIntArrayRegion(res, 0, 5, out);
        return res;
    }
    uint8_t* p1 = nullptr;
    uint8_t* p2 = nullptr;
    if (AndroidBitmap_lockPixels(env, prevBmp, (void**)&p1) != ANDROID_BITMAP_RESULT_SUCCESS) {
        env->SetIntArrayRegion(res, 0, 5, out); return res;
    }
    if (AndroidBitmap_lockPixels(env, currBmp, (void**)&p2) != ANDROID_BITMAP_RESULT_SUCCESS) {
        AndroidBitmap_unlockPixels(env, prevBmp);
        env->SetIntArrayRegion(res, 0, 5, out); return res;
    }
    int s = std::max(1, (int)step);
    int th = std::max(10, (int)thresh);
    int minX = i1.width, minY = i1.height, maxX = -1, maxY = -1;
    long changed = 0, total = 0;
    for (uint32_t y = 0; y < i1.height; y += s) {
        const uint8_t* r1 = p1 + y * i1.stride;
        const uint8_t* r2 = p2 + y * i2.stride;
        for (uint32_t x = 0; x < i1.width; x += s) {
            if (absDiff3(r1 + x * 4, r2 + x * 4) > th) {
                changed++;
                if ((int)x < minX) minX = (int)x;
                if ((int)y < minY) minY = (int)y;
                if ((int)x > maxX) maxX = (int)x;
                if ((int)y > maxY) maxY = (int)y;
            }
            total++;
        }
    }
    AndroidBitmap_unlockPixels(env, prevBmp);
    AndroidBitmap_unlockPixels(env, currBmp);
    if (changed > 0 && maxX >= minX && maxY >= minY) {
        out[0] = minX; out[1] = minY; out[2] = maxX; out[3] = maxY;
        out[4] = total > 0 ? (int)(100L * changed / total) : 0;
    }
    env->SetIntArrayRegion(res, 0, 5, out);
    return res;
}

extern "C" JNIEXPORT jfloat JNICALL
Java___JNI_PKG___NativeCv_colorBarRatio(
        JNIEnv* env, jclass, jobject bmp, jint x1, jint y1, jint x2, jint y2,
        jint r, jint g, jint b, jint tol) {
    if (!bmp) return -1.0f;
    AndroidBitmapInfo info;
    if (AndroidBitmap_getInfo(env, bmp, &info) != ANDROID_BITMAP_RESULT_SUCCESS ||
        info.format != ANDROID_BITMAP_FORMAT_RGBA_8888) return -1.0f;
    uint8_t* px = nullptr;
    if (AndroidBitmap_lockPixels(env, bmp, (void**)&px) != ANDROID_BITMAP_RESULT_SUCCESS) return -1.0f;

    int sx = std::max(0, (int)x1), sy = std::max(0, (int)y1);
    int ex = std::min((int)info.width - 1, (int)x2);
    int ey = std::min((int)info.height - 1, (int)y2);
    long hit = 0, total = 0;
    for (int y = sy; y <= ey; y += 2) {
        const uint8_t* row = px + y * info.stride;
        for (int x = sx; x <= ex; x += 2) {
            const uint8_t* c = row + x * 4;
            int d = std::abs((int)c[0] - r) + std::abs((int)c[1] - g) + std::abs((int)c[2] - b);
            if (d <= tol) hit++;
            total++;
        }
    }
    AndroidBitmap_unlockPixels(env, bmp);
    return total > 0 ? (float)hit / (float)total : 0.0f;
}

extern "C" JNIEXPORT jintArray JNICALL
Java___JNI_PKG___NativeCv_findTemplate(
        JNIEnv* env, jclass, jobject screenBmp, jobject templBmp, jint step) {
    jint out[3] = {-1, -1, 999999};
    jintArray res = env->NewIntArray(3);
    if (!screenBmp || !templBmp) { env->SetIntArrayRegion(res, 0, 3, out); return res; }
    AndroidBitmapInfo si, ti;
    if (AndroidBitmap_getInfo(env, screenBmp, &si) != ANDROID_BITMAP_RESULT_SUCCESS ||
        AndroidBitmap_getInfo(env, templBmp, &ti) != ANDROID_BITMAP_RESULT_SUCCESS ||
        si.format != ANDROID_BITMAP_FORMAT_RGBA_8888 || ti.format != ANDROID_BITMAP_FORMAT_RGBA_8888 ||
        ti.width > si.width || ti.height > si.height) {
        env->SetIntArrayRegion(res, 0, 3, out); return res;
    }
    uint8_t* sp = nullptr;
    uint8_t* tp = nullptr;
    if (AndroidBitmap_lockPixels(env, screenBmp, (void**)&sp) != ANDROID_BITMAP_RESULT_SUCCESS) {
        env->SetIntArrayRegion(res, 0, 3, out); return res;
    }
    if (AndroidBitmap_lockPixels(env, templBmp, (void**)&tp) != ANDROID_BITMAP_RESULT_SUCCESS) {
        AndroidBitmap_unlockPixels(env, screenBmp);
        env->SetIntArrayRegion(res, 0, 3, out); return res;
    }
    int s = std::max(2, (int)step);
    int ts = std::max(2, s / 2);
    long bestScore = 999999999L;
    int bestX = -1, bestY = -1;
    for (uint32_t y = 0; y <= si.height - ti.height; y += s) {
        for (uint32_t x = 0; x <= si.width - ti.width; x += s) {
            long sum = 0, cnt = 0;
            for (uint32_t ty = 0; ty < ti.height; ty += ts) {
                const uint8_t* sr = sp + (y + ty) * si.stride + x * 4;
                const uint8_t* tr = tp + ty * ti.stride;
                for (uint32_t tx = 0; tx < ti.width; tx += ts) {
                    sum += absDiff3(sr + tx * 4, tr + tx * 4);
                    cnt++;
                }
            }
            long avg = cnt > 0 ? sum / cnt : 999999;
            if (avg < bestScore) { bestScore = avg; bestX = (int)x; bestY = (int)y; }
        }
    }
    AndroidBitmap_unlockPixels(env, screenBmp);
    AndroidBitmap_unlockPixels(env, templBmp);
    out[0] = bestX; out[1] = bestY; out[2] = (int)bestScore;
    env->SetIntArrayRegion(res, 0, 3, out);
    return res;
}
