var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "task",
  "title": "مهمة",
  "description": "عمل مطلوب إنجازه. يحجزه وكيل واحد في كل مرة، ثم يسلمه للمراجعة أو لوكيل آخر.",
  "type": "object",
  "required": ["status"],
  "properties": {
    "text": {
      "type": "string",
      "title": "المطلوب",
      "format": "long",
      "x-body": true
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["open", "claimed", "blocked", "review", "done", "dropped"],
      "x-names": {
        "open": "في الانتظار",
        "claimed": "يُعمل عليها",
        "blocked": "متوقفة",
        "review": "تنتظر مراجعتك",
        "done": "أُنجزت",
        "dropped": "أُلغيت"
      },
      "x-tones": {
        "open": "wait",
        "claimed": "busy",
        "blocked": "wait",
        "review": "wait",
        "done": "good",
        "dropped": "off"
      },
      "default": "open"
    },
    "when": {
      "type": "string",
      "title": "متى",
      "enum": ["now", "next", "later"],
      "x-names": {
        "now": "الآن",
        "next": "بعدها",
        "later": "لاحقًا"
      },
      "description": "خارطة الطريق هي المهام مرتبة على هذه الثلاثة.",
      "default": "next"
    },
    "priority": {
      "type": "string",
      "title": "الأولوية",
      "enum": ["high", "normal", "low"],
      "x-names": {
        "high": "عالية",
        "normal": "عادية",
        "low": "منخفضة"
      },
      "default": "normal"
    },
    "for": {
      "type": "string",
      "title": "لمن",
      "description": "owner إذا كان العمل على صاحب الذاكرة، أو معرّف وكيل بعينه. فارغ: لأي وكيل."
    },
    "claimed_by": {
      "type": "string",
      "title": "حجزها",
      "format": "id",
      "x-to": ["agent"]
    },
    "claimed_at": {
      "type": "string",
      "title": "وقت الحجز",
      "format": "date-time"
    },
    "claim_until": {
      "type": "string",
      "title": "ينتهي الحجز",
      "description": "بعده يستطيع وكيل آخر حجزها.",
      "format": "date-time"
    },
    "session": {
      "type": "string",
      "title": "الجلسة",
      "format": "id",
      "x-to": ["session"]
    },
    "sensitive": {
      "type": "boolean",
      "title": "تحتاج موافقة",
      "description": "عمل لا يبدأ قبل موافقة صاحب الذاكرة: نشر، أو حذف، أو دفع، أو تغيير أصل."
    },
    "ok": {
      "type": "string",
      "title": "الموافقة",
      "enum": ["asked", "given", "refused"],
      "x-names": {
        "asked": "مطلوبة",
        "given": "أُعطيت",
        "refused": "رُفضت"
      },
      "x-tones": {
        "asked": "wait",
        "given": "good",
        "refused": "off"
      }
    },
    "why_blocked": {
      "type": "string",
      "title": "سبب التوقف",
      "format": "long"
    },
    "result": {
      "type": "string",
      "title": "النتيجة",
      "format": "long"
    },
    "due": {
      "type": "string",
      "title": "الموعد",
      "format": "date"
    },
    "code": {
      "type": "string",
      "title": "الرمز"
    },
    "done_at": {
      "type": "string",
      "title": "أُنجزت في",
      "format": "date"
    }
  },
  "x-plural": "المهام",
  "x-ask": ["title", "text", "when", "for"],
  "x-folder": "tasks",
  "x-place": "project"
}
`;export{e as default};