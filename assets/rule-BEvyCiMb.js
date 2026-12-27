var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "rule",
  "title": "قاعدة",
  "description": "تعليمة يعمل بها المساعدون. القاعدة المقترحة ليست أمرًا حتى يعتمدها صاحب الذاكرة.",
  "type": "object",
  "required": ["kind", "status"],
  "properties": {
    "kind": {
      "type": "string",
      "title": "النوع",
      "enum": ["mandatory", "default", "preference", "reference"],
      "x-names": {
        "mandatory": "إلزامية",
        "default": "افتراضية",
        "preference": "تفضيل",
        "reference": "مرجع"
      },
      "description": "إلزامية: لا تُتجاوز إلا باستثناء معتمد. افتراضية: يُعمل بها ما لم توجد تعليمة أخص. تفضيل: يُراعى عند الإمكان. مرجع: معلومة أو مثال، وليست أمرًا.",
      "x-tones": {
        "mandatory": "wait"
      }
    },
    "text": {
      "type": "string",
      "title": "نص القاعدة",
      "description": "ما الذي يُفعل أو لا يُفعل، بجملة واضحة.",
      "format": "long",
      "x-body": true
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["proposed", "approved", "rejected", "paused", "archived"],
      "x-names": {
        "proposed": "مقترحة",
        "approved": "معتمدة",
        "rejected": "مرفوضة",
        "paused": "موقوفة",
        "archived": "مؤرشفة"
      },
      "x-tones": {
        "proposed": "wait",
        "approved": "good",
        "rejected": "off",
        "paused": "off"
      },
      "default": "proposed"
    },
    "level": {
      "type": "string",
      "title": "المستوى",
      "enum": ["general", "domain", "project", "section", "task"],
      "x-names": {
        "general": "عامة",
        "domain": "المجال",
        "project": "المشروع",
        "section": "قسم من المشروع",
        "task": "المهمة"
      },
      "description": "يُعرف من مكان الملف. يُكتب فقط لقسم أو مهمة."
    },
    "task": {
      "type": "string",
      "title": "المهمة",
      "format": "id",
      "x-to": ["task"]
    },
    "outputs": {
      "type": "array",
      "title": "نوع الناتج",
      "items": {
        "type": "string",
        "enum": ["app", "website", "report", "slides", "map", "chart", "code", "text", "data"],
        "x-names": {
          "app": "تطبيق",
          "website": "موقع",
          "report": "تقرير",
          "slides": "عرض",
          "map": "خريطة",
          "chart": "رسم بياني",
          "code": "كود",
          "text": "نص",
          "data": "بيانات"
        }
      },
      "description": "تُترك فارغة إذا كانت لكل ناتج."
    },
    "topic": {
      "type": "string",
      "title": "الموضوع",
      "description": "كلمة واحدة لما تتكلم عنه القاعدة، مثل interface-language. قاعدتان بموضوع واحد وقيمتين مختلفتين متعارضتان."
    },
    "value": { "x-with": "topic", "type": "string", "title": "القيمة", "description": "ما تقوله القاعدة في الموضوع، بكلمة واحدة، مثل ar." },
    "priority": {
      "type": "integer",
      "title": "الأولوية",
      "minimum": 1,
      "maximum": 5,
      "description": "5 الأعلى. تُحسم بها قاعدتان من النوع نفسه وفي المستوى نفسه.",
      "default": 3
    },
    "reason": {
      "type": "string",
      "title": "السبب",
      "format": "long"
    },
    "replaces": {
      "type": "array",
      "title": "تحل محل",
      "items": {
        "type": "string",
        "format": "id",
        "x-to": ["rule"]
      }
    },
    "until": {
      "type": "string",
      "title": "تنتهي في",
      "description": "للقواعد المؤقتة. بعد هذا اليوم لا يُعمل بها.",
      "format": "date"
    }
  },
  "x-plural": "القواعد",
  "x-ask": ["title", "text", "kind", "reason"],
  "x-folder": "rules",
  "x-place": "any",
  "x-owner": ["status", "text", "kind"]
}
`;export{e as default};