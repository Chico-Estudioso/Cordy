/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en FindReply de Vendicated y colaboradores (GPL-3.0-or-later).
 * Autor original: newwares.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import ErrorBoundary from "@components/ErrorBoundary";
import type { Message } from "@vencord/discord-types";
import { React, useRef, useState } from "@webpack/common";

import { jumper } from ".";

export default function ReplyNavigator({ replies }: { replies: Message[]; }) {
    const [page, setPage] = useState(1);
    const [visible, setVisible] = useState(true);
    const ref = useRef<HTMLDivElement | null>(null);

    React.useEffect(() => {
        setPage(1);
        setVisible(true);
    }, [replies]);

    React.useEffect(() => {
        function onMouseDown(event: MouseEvent) {
            if (ref.current && event.target instanceof Element && !ref.current.contains(event.target)) {
                setVisible(false);
            }
        }

        document.addEventListener("mousedown", onMouseDown);
        return () => document.removeEventListener("mousedown", onMouseDown);
    }, []);

    function jump(nextPage: number) {
        const bounded = Math.min(Math.max(nextPage, 1), replies.length);
        setPage(bounded);
        const target = replies[bounded - 1];
        jumper.jumpToMessage({
            channelId: target.channel_id,
            messageId: target.id,
            flash: true,
            jumpType: "INSTANT"
        });
    }

    return (
        <ErrorBoundary>
            <div ref={ref} className="vc-findreply-div" style={{ display: visible ? "flex" : "none" }}>
                <button
                    type="button"
                    className="vc-findreply-control"
                    disabled={page <= 1}
                    onClick={() => jump(page - 1)}
                    aria-label="Respuesta anterior"
                >
                    ‹
                </button>
                <span className="vc-findreply-page">{page} / {replies.length}</span>
                <button
                    type="button"
                    className="vc-findreply-control"
                    disabled={page >= replies.length}
                    onClick={() => jump(page + 1)}
                    aria-label="Respuesta siguiente"
                >
                    ›
                </button>
                <button
                    type="button"
                    className="vc-findreply-close"
                    onClick={() => setVisible(false)}
                    aria-label="Cerrar navegador de respuestas"
                >
                    ×
                </button>
            </div>
        </ErrorBoundary>
    );
}
