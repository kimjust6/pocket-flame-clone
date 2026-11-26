/**
 * @file Common facade re-exporting constants, domain repositories, and HTTP helpers.
 * @module common
 */

const constants = require(__hooks + '/lib/constants.js');
const flameRepository = require(__hooks + '/lib/flame-repository.js');
const kanbanRepository = require(__hooks + '/lib/kanban-repository.js');
const profileRepository = require(__hooks + '/lib/profile-repository.js');
const httpHelpers = require(__hooks + '/lib/http-helpers.js');

module.exports = {
    ...constants,
    ...flameRepository,
    ...kanbanRepository,
    ...profileRepository,
    ...httpHelpers
};
