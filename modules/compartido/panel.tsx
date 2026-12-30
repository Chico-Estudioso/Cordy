/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { ReactNode } from "react";

import { CordyIcon } from "../../components/icons";

interface ModulePanelProps {
    settingKey: string;
    description: string;
    authors: string;
    license: string;
    notes?: string[];
    requiresRestart?: boolean;
    children?: ReactNode;
}

/**
 * Contenido informativo común para las add-ons comunitarias y portadas.
 * La cabecera, el interruptor y los ajustes se muestran en la ficha del panel
 * de Cordy; aquí se conservan la descripción ampliada, las notas, el contenido
 * propio del módulo y la atribución original.
 */
export function ModulePanel({ description, authors, license, notes, children }: ModulePanelProps) {
    return (
        <div className="cordy-module-content">
            {children && (
                <div className="cordy-module-extra">
                    {children}
                </div>
            )}

            {description && (
                <div className="cordy-info-block">
                    <div className="cordy-info-heading">
                        <CordyIcon name="info" size={18} />
                        <span>Detalles</span>
                    </div>
                    <p>{description}</p>
                </div>
            )}

            {notes && notes.length > 0 && (
                <div className="cordy-info-block">
                    <div className="cordy-info-heading">
                        <CordyIcon name="info" size={18} />
                        <span>Notas y compatibilidad</span>
                    </div>
                    <ul className="cordy-notes">
                        {notes.map(note => (
                            <li key={note}>{note}</li>
                        ))}
                    </ul>
                </div>
            )}

            <div className="cordy-info-block cordy-credits">
                <div className="cordy-info-heading">
                    <CordyIcon name="shield" size={18} />
                    <span>Créditos y licencia</span>
                </div>
                <p><strong>Autores originales:</strong> {authors}.</p>
                <p className="cordy-muted">
                    Licencia original: {license}. Integración y adaptación para Cordy: Chico-Estudioso y colaboradores.
                </p>
            </div>
        </div>
    );
}
