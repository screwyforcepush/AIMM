'use client'
import React, { useEffect, useRef, useState } from 'react';
import { AiOutlineUser, AiOutlineSend } from "react-icons/ai";
import Markdown from 'react-markdown';
import Image from 'next/image';
import { Radar } from 'react-chartjs-2';
import 'chart.js/auto';

const retryMessage = "Aimme couldn’t finish that response. Please try again.";

async function readAssessmentResponse(response, onDelta) {
    if (!response.ok || !response.body) {
        throw new Error(retryMessage);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let completed;

    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done) {
                if (completed) {
                    return completed;
                }
                throw new Error(retryMessage);
            }

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop();

            for (const line of lines) {
                const event = JSON.parse(line);
                switch (event.type) {
                    case "delta":
                        onDelta(event.content);
                        break;
                    case "completed":
                        completed = event;
                        break;
                    case "error":
                        throw new Error(retryMessage);
                }
            }
        }
    } finally {
        await reader.cancel().catch(() => {});
    }
}

export default function AssessmentChat({
    greeting = "I am a helpful chat assistant. How can I help you?",
    messageLimit = 10,
}) {
    const [prompt, setPrompt] = useState("");
    const [messages, setMessages] = useState([]);
    const [previousResponseId, setPreviousResponseId] = useState();
    const [pendingPrompt, setPendingPrompt] = useState("");
    const [streamingContent, setStreamingContent] = useState("");
    const [error, setError] = useState("");
    const isLoading = Boolean(pendingPrompt);
    const activeRequest = useRef(null);
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    useEffect(() => () => activeRequest.current?.abort(), []);

    useEffect(() => {
        if (!isLoading) {
            inputRef.current?.focus();
        }
    }, [isLoading]);

    useEffect(() => {
        if (isLoading || messages.length > 0) {
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [isLoading, messages, streamingContent, error]);

    async function handleSubmit(e) {
        e.preventDefault();
        const content = prompt.trim();
        if (!content || activeRequest.current) {
            return;
        }

        const request = new AbortController();
        activeRequest.current = request;
        setError("");
        setStreamingContent("");
        setPendingPrompt(content);
        setPrompt("");

        try {
            const response = await fetch("/api/assessment", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ content, previousResponseId }),
                signal: request.signal,
            });
            const result = await readAssessmentResponse(response, delta => {
                setStreamingContent(current => current + delta);
            });

            setMessages(current => [
                ...current,
                { id: `${result.responseId}-user`, role: "user", content },
                { id: result.responseId, role: "assistant", content: result.content },
            ]);
            setPreviousResponseId(result.responseId);
        } catch {
            if (!request.signal.aborted) {
                setPrompt(content);
                setError(retryMessage);
            }
        } finally {
            activeRequest.current = null;
            setPendingPrompt("");
        }
    }

    return (
        <div className="flex flex-col bg-slate-200 shadow-md relative rounded">
            {/* messages */}
            <div className="messages-container custom-max-height overflow-auto" >
                <AssessmentMessage message={{ role: "assistant", content: greeting }} />
                {messages.slice(-messageLimit).map(message => (
                    <AssessmentMessage key={message.id} message={message} />
                ))}
                {isLoading && (
                    <>
                        <AssessmentMessage message={{ role: "user", content: pendingPrompt }} />
                        <AssessmentMessage message={{ role: "assistant", content: streamingContent || "_Thinking..._" }} />
                    </>
                )}

                {/* Invisible element for automatic scrolling */}
                <div ref={messagesEndRef} />
            </div>
            {error && <p role="alert" className="mx-3 mt-2 text-sm text-red-700">{error}</p>}
            <form onSubmit={handleSubmit} className="m-2 flex">
                <input
                    ref={inputRef}
                    disabled={isLoading}
                    className="border rounded-full w-full py-2 px-3 text-gray-700"
                    onChange={event => setPrompt(event.target.value)}
                    value={prompt}
                    placeholder="Message Aimme"
                    aria-label="Send a message to Aimme" />
                {isLoading ?
                    <button
                        disabled
                        className="ml-2 bg-blue-500 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline">
                        <OpenAISpinner />
                    </button>
                    :
                    <button
                        disabled={!prompt.trim()}
                        className="ml-2 bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline">
                        <AiOutlineSend />
                    </button>
                }
            </form>
        </div>
    )
}

function parseContent(content) {
    const marker = /ASSESSMENT_RESULT=\{\[\s*([1-5](?:\s*,\s*[1-5]){5})\s*\]\s*,\s*("(?:[^"\\\r\n]|\\.)+")\}/;
    const match = content.match(marker);
    if (!match) {
        return <Markdown>{content}</Markdown>;
    }

    const scores = match[1].split(",").map(Number);
    let businessName;
    try {
        businessName = JSON.parse(match[2]);
    } catch {
        businessName = match[2].slice(1, -1);
    }

    return (
        <div>
            <Markdown>{content.replace(marker, "")}</Markdown>
            <RadarChart assessment_arr={scores} business_name={businessName} />
            <p>🚀 Would you like some <strong>recommendations</strong> on how to step up your AI game? 🚀</p>
        </div>
    );
}

function AssessmentMessage({ message }) {


    function displayRole(roleName) {
        switch (roleName) {
            case "user":
                return <AiOutlineUser />;
            case "assistant":
                return (
                    <div className="rounded-lg overflow-hidden">
                        <Image src={`/AIMM.jpeg`} width="256" height="256" alt="AIMM" />
                    </div>
                );
        }
    }


    const imageSize = message.content.includes("Aimme Pointsout") ? '20%' : '40px';

    // Inline style for dynamic width control
    const imageStyle = {
        width: imageSize,
        // Additional styles can be added here
    };

    return (
        <div className="flex rounded-lg text-gray-700 bg-white shadow-md m-2 p-4">
            <div style={imageStyle} className={`flex-none  text-4xl mr-5`}>
                {displayRole(message.role)}
            </div>
            <div className="flex-auto overflow-auto px-2">
                <div className="font-roboto text-gray-700" style={{ fontFamily: "'Roboto', sans-serif" }}>
                    {message.role === "assistant" ? parseContent(message.content) : <Markdown>{message.content}</Markdown>}
                </div>
            </div>
        </div>

    )
}

// Based on https://flowbite.com/docs/components/spinner/
function OpenAISpinner() {
    return (
        <svg aria-hidden="true" role="status" className="inline w-4 h-4 text-white animate-spin" viewBox="0 0 100 101" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z" fill="#E5E7EB" />
            <path d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z" fill="currentColor" />
        </svg>
    )
}

export function RadarChart({ assessment_arr, business_name }) {
    const data = {
        labels: ["Strategy and Vision", "Data Management", "Technology and Infrastructure",
            "People and Culture", "Governance and Ethics", "Performance and Scalability"],
        datasets: [{
            label: business_name + "'s AI Maturity Assessment",
            data: assessment_arr,
            fill: true,
            backgroundColor: 'rgba(0, 0, 255, 0.1)',
            borderColor: 'blue',
            pointBackgroundColor: 'blue',
            pointBorderColor: '#fff',
            pointHoverBackgroundColor: '#fff',
            pointHoverBorderColor: 'blue'
        }]
    };

    const options = {
        elements: {
            line: {
                borderWidth: 1.5
            }
        },
        scales: {
            r: {
                angleLines: {
                    display: true
                },
                min: 0,
                max: 5,
                ticks: {
                    stepSize: 1
                }
            }
        },
        plugins: {
            legend: {
                display: false
            },
            title: {
                display: true,
                text: business_name + "'s AI Maturity Assessment",
                font: {
                    size: 16
                }
            }
        }
    };

    return (
        <div className="p-4 bg-white rounded-lg shadow radar-chart">
            <Radar data={data} options={options} />
        </div>
    );
};
