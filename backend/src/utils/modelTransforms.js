export function applyIdTransform(schema) {
  schema.set("toJSON", {
    virtuals: true,
    versionKey: false,
    transform(_document, returned) {
      if (returned._id != null) {
        returned.id = returned._id.toString();
        delete returned._id;
      }
    },
  });
}
