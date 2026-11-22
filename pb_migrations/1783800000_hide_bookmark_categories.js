/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
    const collection = app.findCollectionByNameOrId("bookmark_categories");
    if (!collection.fields.getByName("hidden")) {
        collection.fields.add(new Field({
            "name": "hidden",
            "type": "bool",
            "required": false
        }));
        app.save(collection);
    }
}, (app) => {
    const collection = app.findCollectionByNameOrId("bookmark_categories");
    const field = collection.fields.getByName("hidden");
    if (field) {
        collection.fields.remove(field.id);
        app.save(collection);
    }
})
