var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "record",
  "title": "سجل",
  "description": "الحقول المشتركة بين كل السجلات. كل سجل ملف Markdown واحد: بياناته بين سطري --- في أوله، وشرحه تحتها.",
  "type": "object",
  "required": ["id", "type", "title"],
  "properties": {
    "id": {
      "type": "string",
      "title": "المعرّف",
      "description": "ثابت وفريد في الذاكرة كلها، ولا يتغير ولو تغيّر اسم الملف أو مكانه.",
      "pattern": "^[a-z]+(-[a-z0-9]+)+$"
    },
    "type": {
      "type": "string",
      "title": "النوع",
      "description": "اسم المخطط الذي يصف هذا السجل."
    },
    "title": {
      "type": "string",
      "title": "العنوان",
      "description": "جملة قصيرة تُفهم وحدها."
    },
    "certainty": {
      "type": "string",
      "title": "درجة التأكد",
      "enum": ["confirmed", "proposed", "inferred"],
      "x-names": {
        "confirmed": "مؤكد",
        "proposed": "مقترح",
        "inferred": "مستنتج"
      },
      "description": "مؤكد: قاله صاحب الذاكرة أو أثبته مصدر. مقترح: اقترحه أحد ولم يُعتمد. مستنتج: فهمه مساعد من الوقائع.",
      "x-tones": {
        "confirmed": "good",
        "proposed": "wait",
        "inferred": "wait"
      }
    },
    "source": {
      "type": "array",
      "title": "المصدر",
      "items": {
        "type": "object",
        "title": "مصدر",
        "required": ["who"],
        "properties": {
          "who": {
            "type": "string",
            "title": "من",
            "description": "owner لصاحب الذاكرة، أو معرّف الوكيل، أو اسم شخص أو جهة."
          },
          "where": {
            "type": "string",
            "title": "أين",
            "description": "ملف عند إصدار محدد (owner/repo@commit:path#L10)، أو رابط، أو معرّف سجل."
          },
          "quote": {
            "type": "string",
            "title": "النص",
            "description": "الكلام كما قيل، دون تعديل.",
            "format": "long"
          },
          "date": {
            "type": "string",
            "title": "متى",
            "format": "date"
          }
        }
      },
      "description": "من أين جاءت هذه المعلومة."
    },
    "by": {
      "type": "string",
      "title": "كتبه",
      "description": "owner أو معرّف الوكيل الذي كتب السجل."
    },
    "domain": {
      "type": "array",
      "title": "المجالات",
      "items": {
        "type": "string",
        "format": "id",
        "x-to": ["domain"]
      },
      "description": "المجالات المعرفية التي يخصها السجل. يُؤخذ من المجلد إذا كان السجل داخل knowledge."
    },
    "projects": {
      "type": "array",
      "title": "مشاريع أخرى",
      "items": {
        "type": "string",
        "format": "id",
        "x-to": ["project"]
      },
      "description": "مشاريع يخصها السجل غير المشروع الذي هو في مجلده."
    },
    "section": {
      "type": "string",
      "title": "القسم",
      "description": "قسم المشروع الذي يخصه السجل، باسمه في sections داخل ملف المشروع."
    },
    "links": {
      "type": "array",
      "title": "مرتبط بـ",
      "items": {
        "type": "string",
        "format": "id",
        "x-to": []
      },
      "description": "معرّفات سجلات لها علاقة به."
    },
    "tags": {
      "type": "array",
      "title": "الوسوم",
      "items": {
        "type": "string"
      }
    },
    "pictures": {
      "type": "array",
      "title": "الصور",
      "items": {
        "type": "string"
      },
      "description": "مسار الصورة بجانب الملف، أو رابطها."
    },
    "urls": {
      "type": "array",
      "title": "الروابط",
      "items": {
        "type": "string",
        "format": "uri"
      }
    },
    "aliases": {
      "type": "array",
      "title": "أسماء سابقة",
      "items": {
        "type": "string"
      },
      "description": "معرّفات قديمة ما زالت تدل على هذا السجل."
    },
    "created": {
      "type": "string",
      "title": "أُنشئ",
      "format": "date"
    },
    "updated": {
      "type": "string",
      "title": "عُدّل",
      "description": "تاريخ آخر مراجعة للمحتوى. تاريخ كل تعديل محفوظ في Git.",
      "format": "date"
    },
    "check_by": {
      "type": "string",
      "title": "يُراجع قبل",
      "description": "بعد هذا التاريخ يظهر السجل بين ما يحتاج إلى مراجعة.",
      "format": "date"
    }
  },
  "x-plural": "السجلات"
}
`;export{e as default};