var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "domain",
  "title": "مجال معرفي",
  "description": "منطقة من المعرفة تصلح لأكثر من مشروع. هو ملف README.md في مجلد المجال داخل knowledge.",
  "type": "object",
  "required": ["about"],
  "properties": {
    "title": {
      "type": "string",
      "title": "الاسم"
    },
    "about": {
      "type": "string",
      "title": "ما فيه",
      "format": "long"
    },
    "parent": {
      "type": "string",
      "title": "داخل مجال",
      "description": "المجال الأوسع، إن وُجد.",
      "format": "id",
      "x-to": ["domain"]
    },
    "words": {
      "type": "array",
      "title": "كلمات تدل عليه",
      "items": {
        "type": "string"
      },
      "description": "كلمات إذا وردت في مهمة عُرف أنها تخص هذا المجال."
    },
    "hide": {
      "type": "boolean",
      "title": "مخفي"
    },
    "order": {
      "type": "number",
      "title": "الترتيب"
    }
  },
  "x-plural": "المجالات المعرفية",
  "x-ask": ["title", "about"],
  "x-folder": "knowledge",
  "x-file": "README.md",
  "x-place": "root"
}
`;export{e as default};