/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
    const collection = app.findCollectionByNameOrId("flame_settings");

    const hideApplications = new Field({
        "name": "hide_applications",
        "type": "bool",
        "required": false
    });
    const hideBookmarks = new Field({
        "name": "hide_bookmarks",
        "type": "bool",
        "required": false
    });

    collection.fields.add(hideApplications);
    collection.fields.add(hideBookmarks);
    app.save(collection);
}, (app) => {
    const collection = app.findCollectionByNameOrId("flame_settings");
    const fields = ["hide_applications", "hide_bookmarks"];
    for (const name of fields) {
        const field = collection.fields.getByName(name);
        if (field) {
            collection.fields.remove(field.id);
        }
    }
    app.save(collection);
})
