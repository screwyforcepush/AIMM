# AI Maturity Model (AIMM) Assessment Application

Welcome to the AI Maturity Model (AIMM) Assessment Application, a tool designed to help organizations evaluate their AI capabilities and maturity. This application guides users through a series of questions, generating a personalized AI maturity assessment and providing recommendations for improvement.

## Application Overview

The AIMM Assessment Application leverages advanced AI algorithms to analyze responses and generate insights into an organization's AI maturity across several dimensions, including strategy and vision, data management, technology and infrastructure, people and culture, governance and ethics, and performance and scalability.

## Getting Started

To use the AIMM Assessment Application, follow these steps:

1. Clone the repository to your local machine.
2. Use Node.js 24 and install the locked dependencies by running `npm ci`.
3. Set `OPENAI_API_KEY` in `.env.local` or in the server environment. Optionally set `OPENAI_MODEL` to override the default `gpt-6.1-terra`.
4. Start the application with `npm run dev`.
5. Open `http://localhost:3000` and type **Begin** in the assessment chat.

## OpenAI integration

The assessment streams replies from the OpenAI Responses API. [The assessment instructions](app/api/assessment/instructions.ts) are versioned with the app, and each turn uses the last completed response to preserve context. Refreshing the page starts a new assessment. The radar chart uses the six scores and business name returned in the assessment reply.

For an existing deployment, keep the server-side API key and remove any Assistant ID configuration. The analytics dashboard continues to read its bundled historical data. Previous live assessment sessions need to start again.

## Using the Application

The application interface is intuitive and user-friendly. Users are prompted to answer a series of questions related to their organization's AI initiatives. Upon completion, the application generates a comprehensive AI Maturity Model assessment, visualized through an interactive radar chart. Additionally, users receive tailored recommendations to enhance their AI maturity.

## Features

- **Interactive Assessment**: Engage with a dynamic questionnaire designed to capture the nuances of your organization's AI capabilities.
- **Personalized Insights**: Receive a detailed analysis of your AI maturity across key dimensions.
- **Actionable Recommendations**: Gain access to customized advice aimed at advancing your AI maturity.
- **Visualized Results**: Explore your assessment results through an interactive radar chart for easy interpretation.

## Contributing

We welcome contributions from the community. If you're interested in enhancing the AIMM Assessment Application or have suggestions for improvement, please refer to our contribution guidelines.

## License

This project is licensed under the MIT License. See the LICENSE file for more details.

## Acknowledgments

This project was inspired by the need for organizations to effectively assess and improve their AI capabilities. We thank all contributors and users for their support and feedback.

