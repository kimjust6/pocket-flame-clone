/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
    const collections = ["applications", "bookmarks"];
    for (const name of collections) {
        const collection = app.findCollectionByNameOrId(name);
        if (!collection.fields.getByName("hidden")) {
            collection.fields.add(new Field({
                "name": "hidden",
                "type": "bool",
                "required": false
            }));
            app.save(collection);
        }
    }
}, (app) => {
    const collections = ["applications", "bookmarks"];
    for (const name of collections) {
        const collection = app.findCollectionByNameOrId(name);
        const field = collection.fields.getByName("hidden");
        if (field) {
            collection.fields.remove(field.id);
            app.save(collection);
        }
    }
})
