var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "decision",
  "title": "قرار",
  "description": "ما اعتُمد أو رُفض، ولماذا، وما البدائل.",
  "type": "object",
  "required": ["status"],
  "properties": {
    "text": {
      "type": "string",
      "title": "القرار",
      "format": "long",
      "x-body": true
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["proposed", "applied", "approved", "rejected", "replaced"],
      "x-names": {
        "proposed": "مقترح",
        "applied": "مطبّق، ولم تعتمده بعد",
        "approved": "معتمد",
        "rejected": "مرفوض",
        "replaced": "حل غيره محله"
      },
      "x-tones": {
        "proposed": "wait",
        "applied": "busy",
        "approved": "good",
        "rejected": "off",
        "replaced": "off"
      },
      "default": "proposed"
    },
    "reason": {
      "type": "string",
      "title": "السبب",
      "format": "long"
    },
    "decided": {
      "type": "string",
      "title": "يوم القرار",
      "format": "date"
    },
    "code": {
      "type": "string",
      "title": "الرمز",
      "description": "رمزه في سجلات المشروع، مثل D-014."
    },
    "alternatives": {
      "type": "array",
      "title": "البدائل المرفوضة",
      "items": {
        "type": "object",
        "title": "بديل",
        "required": ["what"],
        "properties": {
          "what": {
            "type": "string",
            "title": "البديل"
          },
          "why": {
            "type": "string",
            "title": "لماذا رُفض",
            "format": "long"
          }
        }
      }
    },
    "replaces": {
      "type": "array",
      "title": "يحل محل",
      "items": {
        "type": "string",
        "format": "id",
        "x-to": ["decision"]
      }
    },
    "study": {
      "type": "array",
      "title": "بُني على",
      "items": {
        "type": "string",
        "format": "id",
        "x-to": ["resource", "note", "lesson"]
      },
      "description": "الدراسة أو المرجع أو الدرس الذي استند إليه."
    }
  },
  "x-plural": "القرارات",
  "x-ask": ["title", "text", "reason", "alternatives", "decided"],
  "x-folder": "decisions",
  "x-place": "any",
  "x-owner": ["status"]
}
`;export{e as default};