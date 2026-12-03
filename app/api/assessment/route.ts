import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { traceable } from "langsmith/traceable";
import { assessmentInstructions } from "./instructions";

export const runtime = "edge";

const streamError = { type: "error" };
const defaultModel = "gpt-6.1-terra";

function logAssessmentError(error: unknown) {
    if (error instanceof OpenAI.APIError) {
        console.error("OpenAI assessment request failed", {
            status: error.status,
            code: error.code,
            requestId: error.requestID,
        });
    } else {
        console.error("OpenAI assessment request failed", error instanceof Error ? error.name : "Unknown error");
    }
}

const handleAssessment = traceable(async (request: NextRequest) => {
    const body = await request.json().catch(() => null);
    const content = body?.content;
    const previousResponseId = body?.previousResponseId;
    if (
        typeof content !== "string" ||
        !content.trim() ||
        (previousResponseId !== undefined &&
            (typeof previousResponseId !== "string" || !/^resp_[a-zA-Z0-9_-]+$/.test(previousResponseId)))
    ) {
        return NextResponse.json({ error: "Invalid assessment message." }, { status: 400 });
    }

    try {
        const openai = new OpenAI();
        const upstream = await openai.responses.create({
            model: process.env.OPENAI_MODEL || defaultModel,
            instructions: assessmentInstructions,
            input: [{ role: "user", content }],
            previous_response_id: previousResponseId,
            store: true,
            stream: true,
        }, { signal: request.signal });

        const encoder = new TextEncoder();
        let cancelled = false;
        const stream = new ReadableStream<Uint8Array>({
            async start(controller) {
                const send = (event: object) => {
                    if (!cancelled) {
                        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
                    }
                };

                try {
                    for await (const event of upstream) {
                        switch (event.type) {
                            case "response.output_text.delta":
                            case "response.refusal.delta":
                                send({ type: "delta", content: event.delta });
                                break;
                            case "response.completed": {
                                const parts = event.response.output.flatMap(item =>
                                    item.type === "message" ? item.content : [],
                                );
                                const content = parts.map(part =>
                                    part.type === "output_text" ? part.text : part.refusal,
                                ).join("");
                                send(content.trim()
                                    ? { type: "completed", responseId: event.response.id, content }
                                    : streamError);
                                return;
                            }
                            case "response.failed":
                                console.error("OpenAI assessment response failed", event.response.error?.code);
                                send(streamError);
                                return;
                            case "response.incomplete":
                                console.error("OpenAI assessment response incomplete", event.response.incomplete_details?.reason);
                                send(streamError);
                                return;
                            case "error":
                                console.error("OpenAI assessment stream failed", event.code);
                                send(streamError);
                                return;
                        }
                    }
                    send(streamError);
                } catch (error) {
                    if (!cancelled && !request.signal.aborted) {
                        logAssessmentError(error);
                        send(streamError);
                    }
                } finally {
                    if (!cancelled) {
                        controller.close();
                    }
                }
            },
            cancel() {
                cancelled = true;
                upstream.controller.abort();
            },
        });

        return new Response(stream, {
            headers: {
                "Content-Type": "application/x-ndjson; charset=utf-8",
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        if (!request.signal.aborted) {
            logAssessmentError(error);
        }
        return NextResponse.json({ error: "Could not start the assessment response." }, { status: 502 });
    }
});

export async function POST(request: NextRequest) {
    return handleAssessment(request);
}
