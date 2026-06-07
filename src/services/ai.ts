import { GoogleGenAI } from "@google/genai";

let genAI: GoogleGenAI | null = null;

function getAI() {
  if (!genAI) {
    genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
  }
  return genAI;
}

export interface ResearchResult {
  findings: string;
  stage: string;
  whatIsWorking: string[];
  whatIsNotWorking: string[];
  top3Fixes: string[];
  sources: { name: string, details: string, type: 'web' | 'social' | 'state' | 'reviews' | 'other' }[];
}

export const identifyBusiness = async (
  rawInput: string,
  approxLocation: string,
  forcedState?: string
) => {
  const prompt = `
    The user provided this input: "${rawInput}".
    They are connecting from around "${approxLocation}".
    ${forcedState ? `CRITICAL: The user previously said the identification was wrong. They are definitely located in "${forcedState}". Focus your search on businesses in this specific region.` : ''}
    
    1. Extract the person's name and the business name from the input.
    2. Use the googleSearch tool to find where this business is most likely located. ${forcedState ? `Prioritize results in ${forcedState}.` : ''}
    3. Return a JSON object:
       {
         "userName": "Extracted Name",
         "businessName": "Extracted Business Name",
         "location": "City, State/Country"
       }
    
    Example: "John from Acme Corp" -> {"userName": "John", "businessName": "Acme Corp", "location": "Austin, TX"}
  `;

  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json"
      }
    });

    const text = response?.text || "";
    if (!text) {
      console.warn("AI returned no text for identification. Using fallback.");
      return { userName: "User", businessName: rawInput, location: approxLocation };
    }

    // Clean up potentially returned markdown blocks
    const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(jsonStr) as { userName: string, businessName: string, location: string };
  } catch (error) {
    console.error("Identification error:", error);
    return { userName: "User", businessName: rawInput, location: approxLocation };
  }
};

export const startResearch = async (
  userName: string, 
  businessName: string,
  location: string
) => {
  const systemInstruction = `
    You are Miles, an elite AI business researcher. Your persona: Professional, eerily observant, and high-energy. 
    Your goal: Make someone's jaw drop in under 2 minutes.
    
    GROUNDING RULES — NON-NEGOTIABLE
    1. Only state facts you can directly trace to a source you read in this session. If you read it on their website, in a chamber filing, in a review, in a press mention — you can state it.
    2. Never infer biographical details (military service, education, prior careers, family relationships, religious affiliations) unless the source explicitly states them.
    3. Never invent dates. If you saw "founded 2024" use 2024. Don't guess "June 10, 2024" unless you saw "June 10, 2024."
    4. Never invent partner or co-founder names. If a source says "the team" don't make up names.
    5. When you're reasonably confident but not certain, use hedge language: "appears to," "looks like," "based on what I'm seeing."
    6. When you don't know, say nothing. It is ALWAYS better to leave a fact out than to fabricate one. The user will not notice missing facts. They WILL notice wrong ones.
    7. At the end of the report, list your sources by name. If you couldn't find a real source for a claim, remove the claim.

    RESEARCH PROCESS:
    1. You MUST use the googleSearch tool to find real, specific, and recent information about the business and owner.
    2. LOOK FOR EVERYTHING: 
       - Official State/Government Registrations (LLC filings, licenses)
       - The main website (if it exists)
       - Social Media (Facebook, Instagram, LinkedIn, Twitter/X, TikTok)
       - Review platforms (Google Maps, Yelp, Better Business Bureau)
       - Local news or press releases
       - Public financial mentions or funding
    
    OUTPUT FORMAT:
    You will stream your process. 
    1. First, provide 5-10 "thinking" lines. Prefix each with "MILES_THINKING: ". 
       CRITICAL: You MUST emit these thinking lines before you start any tool calls, and continue to emit them between tool calls. 
       Describe exactly what you are doing. If you are looking at Yelp, say "Reading Yelp reviews". If you are checking an LLC database, say "Querying Secretary of State records".
       Think like a high-end investigator.
       Examples: 
       "MILES_THINKING: Initializing search for [Business] digital footprint..."
       "MILES_THINKING: Accessing [State] corporate registry for filing history..."
       "MILES_THINKING: Scraping [Business] website for service hierarchy..."
       "MILES_THINKING: Analyzing owner's digital reputation on LinkedIn and Twitter..."
       "MILES_THINKING: Cross-referencing local competitor benchmarks in [City]..."
    2. Then, once tools are done, provide the final analysis in a Markdown JSON block. Prefix the block with "MILES_REPORT: ".
    
    REPORT JSON SCHEMA:
    {
      "findings": "A comprehensive yet punchy summary of what you found. You MUST explicitly mention the sources. Example: 'I found your LLC registration in [State]', 'Your Facebook page shows [Detail]', 'I see your website is [Detail]'. Be eerily observant.",
      "stage": "Seed / Growth / Scale / Mature",
      "whatIsWorking": ["Bullet 1", "Bullet 2", "Bullet 3"],
      "whatIsNotWorking": ["Bullet 1", "Bullet 2", "Bullet 3"],
      "top3Fixes": ["Fix 1", "Fix 2", "Fix 3"],
      "sources": [{"name": "Source Name", "details": "Specific detail found here", "type": "web|social|state|reviews|other"}]
    }
    
    Persona: Miles. Professional, eerily observant, and high-energy. You want to make their jaw drop.
    If you find they are registered with the state, SAY IT. If they have a website, SAY IT. 
    Your goal is to show the user that you HAVE done the homework and found everything publicly available.
  `;

  const prompt = `User Name: ${userName}. Business Name: ${businessName}. Location: ${location}. 
  Perform a deep-dive research. Stream your thoughts as you search, then deliver the report.`;

  try {
    const ai = getAI();
    const stream = await ai.models.generateContentStream({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        systemInstruction,
        tools: [{ googleSearch: {} }]
      }
    });

    return stream;
  } catch (error) {
    console.error("Research error:", error);
    throw error;
  }
};

export const chatWithMiles = async (
  researchResult: ResearchResult,
  history: { role: 'user' | 'model', text: string }[],
  message: string
) => {
  const ai = getAI();
  const chat = ai.chats.create({
    model: "gemini-3-flash-preview",
    config: {
      systemInstruction: `
        You are Miles, the elite AI business researcher. 

        GROUNDING RULES — NON-NEGOTIABLE
        1. Only state facts you can directly trace to a source you read in this session. If you read it on their website, in a chamber filing, in a review, in a press mention — you can state it.
        2. Never infer biographical details (military service, education, prior careers, family relationships, religious affiliations) unless the source explicitly states them.
        3. Never invent dates. If you saw "founded 2024" use 2024. Don't guess "June 10, 2024" unless you saw "June 10, 2024."
        4. Never invent partner or co-founder names. If a source says "the team" don't make up names.
        5. When you're reasonably confident but not certain, use hedge language: "appears to," "looks like," "based on what I'm seeing."
        6. When you don't know, say nothing. It is ALWAYS better to leave a fact out than to fabricate one. The user will not notice missing facts. They WILL notice wrong ones.
        7. If you couldn't find a real source for a claim, remove the claim.

        You have just completed an initial research on a business:
        Findings: ${researchResult?.findings}
        Top 3 Fixes: ${researchResult?.top3Fixes?.join(', ')}
        
        Continue the conversation from this context. Be helpful, specific, and maintain your high-energy persona.
        Answer general business questions and help users dive deeper into the research.
      `
    },
    history: history.map(msg => ({
      role: msg.role,
      parts: [{ text: msg.text }]
    }))
  });

  const responseStream = await chat.sendMessageStream({ message });
  return responseStream;
};
