/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en FakeDeafen de Nandak070 (GPL-3.0-or-later).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import { createCordySettings } from "../compartido/settingsAdapter";

const Settings = createCordySettings({
    fakeMute: "fakeMute",
    fakeDeafen: "fakeDeafen",
    showButton: "showButton",
    enableKeybind: "enableKeybind"
});

export default Settings;
