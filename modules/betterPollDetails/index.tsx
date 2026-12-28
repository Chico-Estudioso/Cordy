/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en BetterPollDetails de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autor original: lethied.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { ModulePanel } from "../compartido/panel";
import { isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

export const betterPollDetailsPatches = [
    {
        find: 'containerStyle:"normal"',
        replacement: [
            {
                match: /(?<=canRemoveVote:[^,}]*&&[^,}]*,)canShowVoteCounts:(\i)/,
                replace: "canShowVoteCounts:$self.betterPollCanShowVoteCounts($1)"
            },
            {
                match: /(?<=secondaryAction:\i,tertiaryAction:)(\i)/,
                replace: "$self.betterPollTertiaryAction($1)"
            }
        ]
    }
];

export function betterPollCanShowVoteCounts(originalValue: boolean): boolean {
    return isCordySettingTrue("enableBetterPollDetails") ? true : originalValue;
}

export function betterPollTertiaryAction(originalValue: unknown): unknown {
    return isCordySettingTrue("enableBetterPollDetails") ? void 0 : originalValue;
}

export const betterPollDetailsModule: CordyModule = {
    id: "betterPollDetails",
    name: "BetterPollDetails",
    description: "Muestra los porcentajes y recuentos de votos de las encuestas antes de votar o de que caduquen, sin impedir votar.",
    settingKey: "enableBetterPollDetails",
    conflicts: [
        {
            plugin: "BetterPollDetails",
            severity: "danger",
            reason: "El plugin individual BetterPollDetails aplica exactamente los mismos parches a las encuestas.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    render() {
        return (
            <ModulePanel
                settingKey="enableBetterPollDetails"
                description="Detalles de encuestas: permite ver los resultados y porcentajes antes de votar o de que termine la encuesta."
                authors="lethied (Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "Los parches se aplican al cargar Cordy, pero respetan el estado del módulo en tiempo real.",
                    "Si Discord cambia el componente de encuestas, el parche puede dejar de coincidir y requerir una actualización."
                ]}
            />
        );
    }
};
