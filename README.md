# علم يُنتفع به

استوديو عربي لشرح القرآن الكريم وإنتاج فيديو تعليمي (MP4) جاهز لليوتيوب والسوشيال ميديا.
تطبيق ويب ثابت (HTML + JS) بلا خادم: يعمل بالكامل في المتصفح.

## التشغيل محليًا
```bash
python3 -m http.server 8000
# ثم افتح http://localhost:8000
```
> لا تفتح `index.html` بالنقر المزدوج (file://) لأن تحميل ملفات المصحف يحتاج خادمًا.

## النشر على GitHub Pages
Settings ← Pages ← Source: `Deploy from a branch` ← Branch: `main` / root ← Save.
الرابط: `https://USERNAME.github.io/REPO/` (HTTPS مطلوب للميكروفون والتفريغ الصوتي).
التفريغ الصوتي يعمل في Chrome وEdge عبر Web Speech API ويحتاج اتصالًا بالإنترنت.

## المصادر والتراخيص
- النص العثماني: مشروع تنزيل (tanzil.net) عبر حزمة quran-json (CC BY 4.0)، يُعرض دون تعديل.
- بيانات الصفحات والأسطر وخط KFGQPC حفص: حزمة @quran.ws/text (CC BY 4.0).
- ترقيم الصفحات: حزمة quran-meta (MIT).
- مكتبة mp4-muxer من CDN (MIT).
- خطوط Google: Amiri Quran وAmiri وCairo (OFL).
