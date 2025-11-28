---
description: دليل إعداد Cloudflare و SSL للمشروع
---

# 🚀 دليل إعداد Cloudflare و SSL لمشروع Smart Campus Assistant

> [!IMPORTANT]
> هذا الدليل مصمم خصيصاً لمشروع Smart Campus Assistant الذي يحتوي على ميزات أمان متقدمة (MFA, GPS, Device Security).

---

## 📋 المتطلبات الأولية

قبل البدء، تأكد من توفر:

- ✅ **Domain Name** (اسم نطاق) - مثل: `smart-campus.com`
- ✅ **حساب استضافة** - Shared Hosting أو VPS
- ✅ **صلاحية تغيير Nameservers** عند مزود الدومين
- ✅ **بريد إلكتروني** - لإنشاء حساب Cloudflare

---

## 🌟 المرحلة 1: إنشاء حساب Cloudflare

### الخطوة 1.1: التسجيل في Cloudflare

1. اذهب إلى: [https://dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up)
2. أدخل بريدك الإلكتروني وكلمة مرور قوية
3. افتح بريدك الإلكتروني وفعّل الحساب

### الخطوة 1.2: إضافة موقعك

1. بعد تسجيل الدخول، اضغط **"Add a Site"**
2. أدخل اسم الدومين الخاص بك (مثل: `smart-campus.com`)
3. اضغط **"Add site"**

### الخطوة 1.3: اختيار الخطة

- اختر **"Free Plan"** (مجاني تماماً)
- الخطة المجانية تشمل:
  - ✅ SSL مجاني
  - ✅ CDN عالمي
  - ✅ DDoS Protection أساسي
  - ✅ Web Application Firewall (WAF)
  - ✅ Analytics

---

## 🔧 المرحلة 2: استيراد DNS Records

### الخطوة 2.1: مراجعة السجلات

- Cloudflare سيقوم تلقائياً بفحص سجلات DNS الحالية
- انتظر حتى ينتهي الفحص (عادة 30-60 ثانية)
- ستظهر قائمة بكل السجلات الموجودة

### الخطوة 2.2: التحقق من السجلات المهمة

تأكد من وجود هذه السجلات:

| النوع | الاسم | القيمة | Proxy Status |
|-------|-------|---------|--------------|
| A | @ | IP Address | Proxied 🟠 |
| A | www | IP Address | Proxied 🟠 |
| CNAME | api | yourdomain.com | Proxied 🟠 |

> [!TIP]
> **Proxied** (البرتقالي) يعني أن Cloudflare سيحمي ويسرع هذا السجل. اتركها كما هي!

### الخطوة 2.3: إضافة سجلات جديدة (إذا لزم الأمر)

إذا كنت تستخدم subdomain للـ API:
```
Type: A Record
Name: api
Content: [IP Address of your server]
Proxy status: Proxied
TTL: Auto
```

---

## 🌐 المرحلة 3: تغيير Nameservers

### الخطوة 3.1: الحصول على Nameservers من Cloudflare

بعد مراجعة DNS Records، ستحصل على nameservers جديدة، مثل:
```
alexa.ns.cloudflare.com
todd.ns.cloudflare.com
```

> [!WARNING]
> **لا تغلق هذه الصفحة!** ستحتاج هذه المعلومات في الخطوات القادمة.

### الخطوة 3.2: تغيير Nameservers عند مزود الدومين

تختلف الطريقة حسب مزود الدومين. إليك أمثلة:

#### إذا كنت تستخدم Namecheap:
1. سجل دخول إلى [Namecheap Dashboard](https://www.namecheap.com/)
2. اذهب إلى **Domain List**
3. اضغط **Manage** بجوار الدومين
4. اختر **Custom DNS** من قائمة Nameservers
5. أدخل الـ nameservers من Cloudflare
6. احفظ التغييرات

#### إذا كنت تستخدم GoDaddy:
1. سجل دخول إلى [GoDaddy](https://www.godaddy.com/)
2. اذهب إلى **My Products**
3. اضغط **DNS** بجوار الدومين
4. انزل إلى **Nameservers** → اضغط **Change**
5. اختر **Custom** وأدخل nameservers من Cloudflare
6. احفظ

#### إذا كنت تستخدم مزود آخر:
ابحث على Google عن: `"اسم المزود" change nameservers`

### الخطوة 3.3: التحقق من التغيير

- ارجع إلى Cloudflare Dashboard
- اضغط **"Done, check nameservers"**
- قد يستغرق الأمر من **24-48 ساعة** حتى ينتشر التغيير عالمياً
- ستصلك رسالة بريد إلكتروني عند اكتمال التفعيل

> [!NOTE]
> يمكنك التحقق من حالة Nameservers باستخدام:
> - [https://www.whatsmydns.net/](https://www.whatsmydns.net/)
> - أدخل الدومين واختر "NS" من القائمة

---

## 🔒 المرحلة 4: إعداد SSL/TLS (الأهم!)

### الخطوة 4.1: اختيار وضع SSL

1. في Cloudflare Dashboard، اذهب إلى **SSL/TLS**
2. من تبويب **Overview**، اختر وضع SSL:

| الوضع | متى تستخدمه | الأمان |
|-------|-------------|--------|
| **Full (strict)** ✅ | عندما يكون لديك SSL على السيرفر | ⭐⭐⭐ |
| Full | عندما يكون لديك SSL ذاتي التوقيع | ⭐⭐ |
| Flexible | عندما لا يوجد SSL على السيرفر | ⭐ |

> [!IMPORTANT]
> **الموصى به لمشروعك: Full (strict)**
> 
> هذا يضمن تشفير كامل من المتصفح → Cloudflare → السيرفر

### الخطوة 4.2: تفعيل Always Use HTTPS

1. في نفس صفحة **SSL/TLS**
2. اذهب إلى تبويب **Edge Certificates**
3. فعّل الخيارات التالية:

| الخيار | الحالة | الوصف |
|--------|---------|-------|
| Always Use HTTPS | **ON** ✅ | إجبار كل الزوار على استخدام HTTPS |
| Automatic HTTPS Rewrites | **ON** ✅ | تحويل الروابط تلقائياً إلى HTTPS |
| Certificate Transparency Monitoring | **ON** ✅ | مراقبة أمان الشهادات |

### الخطوة 4.3: تعيين Minimum TLS Version

- في نفس الصفحة، ابحث عن **Minimum TLS Version**
- اختر **TLS 1.2** (موصى به لمشروع تعليمي)
- أو **TLS 1.3** (للأمان الأقصى، لكن قد يسبب مشاكل مع متصفحات قديمة)

### الخطوة 4.4: تفعيل HSTS (اختياري لكن موصى به)

> [!WARNING]
> **تحذير:** HSTS لا يمكن التراجع عنه بسهولة. لا تفعّله إلا بعد التأكد أن الموقع يعمل بشكل صحيح على HTTPS.

1. في تبويب **Edge Certificates**
2. ابحث عن **HTTP Strict Transport Security (HSTS)**
3. اضغط **Enable HSTS**
4. استخدم هذه الإعدادات:

```
Status: Enabled
Max Age Header: 6 months
Apply HSTS policy to subdomains: Yes
Preload: No (حتى تتأكد من كل شيء)
No-Sniff Header: Yes
```

---

## 🔒 المرحلة 5: تثبيت Let's Encrypt على السيرفر

> [!NOTE]
> هذه الخطوة ضرورية إذا اخترت وضع SSL **Full (strict)** في Cloudflare.

### الخيار A: استخدام cPanel (الأسهل)

1. سجل دخول إلى cPanel الخاص بالاستضافة
2. ابحث عن **SSL/TLS Status** أو **Let's Encrypt**
3. اختر الدومين الخاص بك
4. اضغط **Install** أو **Issue**
5. انتظر حتى يكتمل التثبيت (عادة 1-2 دقيقة)

### الخيار B: استخدام Certbot على VPS

إذا كنت تستخدم VPS مع Ubuntu/Debian:

```bash
// turbo
sudo apt update
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
sudo systemctl reload nginx
```

إذا كنت تستخدم Apache بدلاً من Nginx:
```bash
sudo apt install certbot python3-certbot-apache
sudo certbot --apache
```

> [!TIP]
> Certbot سيجدد الشهادة تلقائياً كل 90 يوم.

---

## ⚡ المرحلة 6: تحسين الأداء والحماية

### الخطوة 6.1: إعدادات Caching

1. اذهب إلى **Caching** في Cloudflare Dashboard
2. اضبط **Caching Level** إلى **Standard**
3. فعّل **Always Online** (نسخة مؤقتة إذا تعطل السيرفر)

### الخطوة 6.2: إعدادات Speed (السرعة)

1. اذهب إلى **Speed** → **Optimization**
2. فعّل الخيارات التالية:

| الخيار | الحالة | الفائدة |
|--------|---------|---------|
| Auto Minify (JS, CSS, HTML) | **ON** ✅ | تقليل حجم الملفات |
| Brotli Compression | **ON** ✅ | ضغط أفضل من Gzip |
| Early Hints | **ON** ✅ | تسريع تحميل الصفحة |
| Rocket Loader | **OFF** ⛔ | قد يسبب مشاكل مع React/Vite |

> [!CAUTION]
> **لا تفعّل Rocket Loader** مع مشاريع React/Vite - سيسبب مشاكل في الـ JavaScript!

### الخطوة 6.3: إعدادات Firewall (WAF)

1. اذهب إلى **Security** → **WAF**
2. تأكد أن **WAF Managed Rules** مفعّلة
3. للحماية الإضافية، أضف **Rate Limiting Rules**:

```
Rule Name: Protect Login Endpoint
Expression: (http.request.uri.path eq "/api/auth/login")
Action: Challenge
Rate: 5 requests per 10 seconds
```

### الخطوة 6.4: حظر الدول غير المستهدفة (اختياري)

إذا كان مشروعك للطلاب في مصر فقط:

1. اذهب إلى **Security** → **WAF**
2. أضف **Custom Rule**:

```
Rule Name: Allow Egypt Only
Expression: (ip.geoip.country ne "EG")
Action: Challenge أو Block
```

---

## 🧪 المرحلة 7: الاختبار والتحقق

### الخطوة 7.1: اختبار SSL

استخدم هذه الأدوات للتحقق من جودة SSL:

1. **SSL Labs Test**: [https://www.ssllabs.com/ssltest/](https://www.ssllabs.com/ssltest/)
   - أدخل الدومين الخاص بك
   - انتظر النتائج (2-3 دقائق)
   - الهدف: **A أو A+**

2. **Why No Padlock**: [https://www.whynopadlock.com/](https://www.whynopadlock.com/)
   - للتحقق من Mixed Content issues

### الخطوة 7.2: اختبار السرعة

- **GTmetrix**: [https://gtmetrix.com/](https://gtmetrix.com/)
- **PageSpeed Insights**: [https://pagespeed.web.dev/](https://pagespeed.web.dev/)
- **WebPageTest**: [https://www.webpagetest.org/](https://www.webpagetest.org/)

### الخطوة 7.3: اختبار الأمان

```bash
# اختبار HTTPS Redirect
curl -I http://yourdomain.com
# يجب أن يوجه إلى https://

# اختبار Headers
curl -I https://yourdomain.com
# تحقق من وجود:
# - strict-transport-security
# - x-content-type-options
# - x-frame-options
```

---

## 🔧 إعدادات إضافية لمشروع Smart Campus

### تحديث إعدادات Vite

تأكد من تحديث `vite.config.ts` لدعم HTTPS في التطوير:

```typescript
// في vite.config.ts
export default defineConfig({
  server: {
    https: false, // في Development
    proxy: {
      '/api': {
        target: 'https://yourdomain.com',
        changeOrigin: true,
        secure: true
      }
    }
  }
})
```

### تحديث Environment Variables

في `.env.production`:

```env
VITE_API_URL=https://yourdomain.com/api
VITE_APP_URL=https://yourdomain.com
```

### إعدادات CORS على السيرفر

تأكد من إعدادات CORS الصحيحة:

```javascript
// في server configuration
app.use(cors({
  origin: 'https://yourdomain.com',
  credentials: true
}));
```

---

## 🚨 استكشاف الأخطاء وحلها

### مشكلة: "Too Many Redirects"

**السبب:** تعارض بين إعدادات Cloudflare والسيرفر

**الحل:**
1. تأكد أن السيرفر **لا يجبر** HTTPS redirect
2. اترك Cloudflare يتولى redirect عبر "Always Use HTTPS"
3. اضبط SSL Mode إلى **Full** بدلاً من Full (Strict) مؤقتاً

### مشكلة: "Your Connection is Not Private"

**السبب:** مشكلة في شهادة SSL

**الحل:**
1. تأكد أن Nameservers تم تغييرها بنجاح
2. انتظر حتى 24 ساعة للنشر الكامل
3. تأكد من تثبيت Let's Encrypt على السيرفر (للوضع Full Strict)

### مشكلة: "Mixed Content Warnings"

**السبب:** بعض الموارد يتم تحميلها عبر HTTP بدلاً من HTTPS

**الحل:**
1. فعّل **Automatic HTTPS Rewrites** في Cloudflare
2. راجع الكود وتأكد أن كل الروابط تستخدم `https://` أو relative paths
3. استخدم أداة: [https://www.whynopadlock.com/](https://www.whynopadlock.com/)

### مشكلة: بطء الموقع بعد Cloudflare

**السبب:** إعدادات Caching غير صحيحة

**الحل:**
1. تأكد أن Proxy Status للسجلات المهمة هو **Proxied** (برتقالي)
2. اضبط Cache Level إلى Standard
3. استخدم Page Rules لتخصيص caching لصفحات معينة

---

## 📊 متابعة الأداء

### Cloudflare Analytics

- اذهب إلى **Analytics & Logs** → **Traffic**
- راقب:
  - عدد الزوار
  - Bandwidth المستخدم
  - الطلبات المحظورة
  - توزيع الزوار جغرافياً

### إعداد Email Alerts

1. اذهب إلى **Notifications**
2. فعّل التنبيهات لـ:
   - SSL Certificate expiring
   - DDoS attacks detected
   - High error rates
   - Security events

---

## ✅ Checklist نهائي

قبل الإطلاق النهائي، تأكد من:

- [ ] Nameservers تم تغييرها وتفعيلها
- [ ] SSL Mode مضبوط على **Full (Strict)**
- [ ] **Always Use HTTPS** مفعّل
- [ ] Let's Encrypt مثبت على السيرفر
- [ ] نتيجة SSL Labs Test هي A أو A+
- [ ] الموقع يعمل على https:// بدون أخطاء
- [ ] لا توجد Mixed Content warnings
- [ ] WAF Managed Rules مفعّلة
- [ ] Auto Minify مفعّل (JS, CSS, HTML)
- [ ] Brotli Compression مفعّل
- [ ] Rocket Loader **مُعطّل** (مهم لـ React)
- [ ] Environment Variables محدثة للإنتاج
- [ ] CORS settings صحيحة

---

## 📚 موارد إضافية

- [Cloudflare Learning Center](https://www.cloudflare.com/learning/)
- [Let's Encrypt Documentation](https://letsencrypt.org/docs/)
- [SSL Labs Best Practices](https://github.com/ssllabs/research/wiki/SSL-and-TLS-Deployment-Best-Practices)
- [OWASP Security Headers](https://owasp.org/www-project-secure-headers/)

---

## 🎯 الخطوات التالية

بعد إتمام هذا الإعداد:

1. **اختبار شامل** للموقع على https://
2. **مراقبة Analytics** في Cloudflare لمدة أسبوع
3. **ضبط Cache Rules** بناءً على استخدام المستخدمين
4. **إعداد Page Rules** لتحسين أداء صفحات معينة
5. **تفعيل HSTS Preload** بعد التأكد من استقرار كل شيء

---

> [!TIP]
> **نصيحة أخيرة:** احفظ نسخة من إعدادات Cloudflare الحالية قبل إجراء أي تغييرات كبيرة. يمكنك استخدام Cloudflare API لعمل backup تلقائي.
