import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Send, User, Building2, Sparkles, Loader2, ArrowRight, Github, Twitter, LogIn, ChevronRight, Plus, Trash2, Edit2, Save, X, ExternalLink } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { startResearch, chatWithMiles, ResearchResult } from './services/ai';
import { auth, signInWithGoogle, db } from './lib/firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, doc, getDoc, setDoc, deleteDoc, updateDoc } from 'firebase/firestore';
import ReactMarkdown from 'react-markdown';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', errInfo);
  // No longer throwing to avoid blank white screens from non-fatal errors
}

function FeedbackForm({ onBack }: { onBack: () => void }) {
  const [formData, setFormData] = useState({ name: '', email: '', feedback: '' });
  const [captcha, setCaptcha] = useState({ q: '', a: 0 });
  const [userAnswer, setUserAnswer] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    generateCaptcha();
  }, []);

  const generateCaptcha = () => {
    const num1 = Math.floor(Math.random() * 10) + 1;
    const num2 = Math.floor(Math.random() * 10) + 1;
    setCaptcha({ q: `${num1} + ${num2}`, a: num1 + num2 });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parseInt(userAnswer) !== captcha.a) {
      setError("Incorrect captcha. Please try again.");
      generateCaptcha();
      setUserAnswer('');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // 1. Save to Firestore for record keeping
      await addDoc(collection(db, 'feedback'), {
        ...formData,
        userId: auth.currentUser?.uid || null,
        createdAt: serverTimestamp()
      });

      // 2. Send email via backend (Resend)
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error("Email sending failed:", errorData.error);
        // We don't block the UI success if Firestore save worked, 
        // but we'll log the error.
      }

      setIsSuccess(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'feedback');
      setError("Failed to submit feedback. Please try again later.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-xl mx-auto bg-white/5 border border-white/10 rounded-[2.5rem] p-12 text-center"
      >
        <div className="w-20 h-20 bg-green-500/10 rounded-3xl flex items-center justify-center mx-auto mb-8 border border-green-500/20">
          <Sparkles className="w-10 h-10 text-green-500" />
        </div>
        <h2 className="text-3xl font-bold italic mb-4">Feedback Received!</h2>
        <p className="text-gray-400 mb-8">Thank you for helping Miles get smarter. We appreciate your input!</p>
        <button 
          onClick={onBack}
          className="px-8 py-3 bg-white text-black rounded-2xl font-bold hover:bg-orange-500 hover:text-white transition-all"
        >
          Back to Research
        </button>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl mx-auto"
    >
      <div className="bg-white/5 border border-white/10 rounded-[2.5rem] p-8 md:p-12 relative overflow-hidden">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 bg-orange-500/10 rounded-2xl flex items-center justify-center border border-orange-500/20">
            <Send className="w-6 h-6 text-orange-500" />
          </div>
          <div>
            <h2 className="text-3xl font-bold italic">Share Your Thoughts</h2>
            <p className="text-gray-500 text-sm">Help us build the ultimate business companion.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">Name</label>
              <input 
                type="text" 
                required
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                placeholder="Your Name"
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:border-orange-500/50 transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">Email</label>
              <input 
                type="email" 
                required
                value={formData.email}
                onChange={e => setFormData({ ...formData, email: e.target.value })}
                placeholder="email@example.com"
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:border-orange-500/50 transition-all outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">Your Feedback</label>
            <textarea 
              required
              value={formData.feedback}
              onChange={e => setFormData({ ...formData, feedback: e.target.value })}
              placeholder="What could be better? What do you love?"
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:border-orange-500/50 transition-all outline-none min-h-[150px] resize-none"
            />
          </div>

          <div className="p-6 bg-white/5 border border-white/10 rounded-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1">Human Verification</label>
                <p className="text-sm text-gray-400">Miles wants to know you're real: <span className="text-orange-500 font-bold">{captcha.q} = ?</span></p>
              </div>
              <input 
                type="number" 
                required
                value={userAnswer}
                onChange={e => setUserAnswer(e.target.value)}
                placeholder="Ans"
                className="w-24 bg-black/40 border border-white/10 rounded-xl px-4 py-2 text-center text-white focus:border-orange-500 transition-all outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="text-red-400 text-sm italic text-center font-medium">{error}</p>
          )}

          <div className="flex gap-4 pt-4">
            <button 
              type="button"
              onClick={onBack}
              className="flex-1 px-8 py-4 bg-white/5 border border-white/10 rounded-2xl font-bold hover:bg-white/10 transition-all"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={isSubmitting}
              className="flex-[2] px-8 py-4 bg-orange-600 text-white rounded-2xl font-bold hover:bg-orange-500 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  Submit Feedback
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </motion.div>
  );
}

export default function App() {
  const [userName, setUserName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [combinedInput, setCombinedInput] = useState('');
  const [hasRetried, setHasRetried] = useState(false);
  const [step, setStep] = useState<'input' | 'identifying' | 'confirming' | 'thinking' | 'result' | 'roadmap' | 'admin' | 'failed' | 'feedback'>('input');
  
  const handleManualChat = () => {
    setResult({
      findings: "Miles is standing by. I couldn't find your records automatically, so you'll need to fill me in on the details manually. What's the business name and where are you located?",
      stage: "Discovery",
      whatIsWorking: ["Miles' enthusiasm", "Your proximity to growth"],
      whatIsNotWorking: ["Automatic identification", "Data connection"],
      top3Fixes: ["Provide location details", "Specify business category", "Describe your current challenge"],
      sources: []
    });
    setStep('result');
    setMessages([{
      role: 'model',
      text: "Alright, I'm here! My automatic sensors couldn't pick up your signal clear enough. Tell me exactly what business we're looking at and where you're located. I'll start the deep-dive from there!",
    }]);
  };
  const [detectedLocation, setDetectedLocation] = useState('');
  const [thoughts, setThoughts] = useState<{ text: string, timestamp: string }[]>([]);
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [messages, setMessages] = useState<{ role: 'user' | 'model', text: string }[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [researchId, setResearchId] = useState<string | null>(null);
  const [roadmapCards, setRoadmapCards] = useState<any[]>([]);
  const [editingCard, setEditingCard] = useState<any>(null);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [sessionMetadata, setSessionMetadata] = useState<{
    sessionId: string;
    referrer: string;
    userAgent: string;
    ip: string;
    city: string;
    region: string;
    country: string;
  }>({
    sessionId: Math.random().toString(36).substring(2, 15),
    referrer: '',
    userAgent: '',
    ip: '',
    city: '',
    region: '',
    country: ''
  });

  const thoughtsEndRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSessionMetadata(prev => ({
      ...prev,
      referrer: typeof document !== 'undefined' ? document.referrer : '',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    }));
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAuthLoading(false);
      if (u) {
        try {
          // Save/Sync user profile
          setDoc(doc(db, 'users', u.uid), {
            uid: u.uid,
            displayName: u.displayName,
            email: u.email,
            createdAt: serverTimestamp()
          }, { merge: true }).catch(err => {
            console.error("User profile sync failed:", err);
          });
        } catch (e) {
          console.error("User profile sync error:", e);
        }
      }
    });
  }, []);

  useEffect(() => {
    thoughtsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thoughts]);

  useEffect(() => {
    const q = query(collection(db, 'roadmapCards'), orderBy('order', 'asc'));
    return onSnapshot(q, (snapshot) => {
      const cards = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRoadmapCards(cards);
    }, (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'roadmapCards');
      } catch (e) {
        console.error("Failed to load roadmap cards", e);
      }
    });
  }, []);

  const isAdminUser = user?.email === 'kelsi@gobizer.com';

  const handleSaveRoadmapCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminUser) return;

    try {
      if (editingCard.id) {
        await updateDoc(doc(db, 'roadmapCards', editingCard.id), {
          ...editingCard,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'roadmapCards'), {
          ...editingCard,
          updatedAt: serverTimestamp()
        });
      }
      setEditingCard(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'roadmapCards');
    }
  };

  const handleDeleteCard = async (id: string) => {
    if (!isAdminUser || !window.confirm('Delete this card?')) return;
    try {
      await deleteDoc(doc(db, 'roadmapCards', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'roadmapCards');
    }
  };

  const handleStartResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!combinedInput.trim()) return;

    setStep('identifying');
    setHasRetried(false);
    const timestamp = () => new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setThoughts([]); // Clear thoughts for the final deep research later
    setResult(null);
    setMessages([]);
    
    try {
      // 1. Get Location
      try {
        const locRes = await fetch('https://ipapi.co/json/');
        const locData = await locRes.json();
        const locationText = `${locData.city}, ${locData.region}, ${locData.country_name}`;
        setSessionMetadata(prev => ({
          ...prev,
          ip: locData.ip,
          city: locData.city,
          region: locData.region,
          country: locData.country_name
        }));
        
        const { identifyBusiness } = await import('./services/ai');
        const identRes = await identifyBusiness(combinedInput, locationText);
        
        setUserName(identRes.userName);
        setBusinessName(identRes.businessName);
        setDetectedLocation(identRes.location);
        setStep('confirming');
      } catch (e) {
        // Fallback for location detection
        const { identifyBusiness } = await import('./services/ai');
        const identRes = await identifyBusiness(combinedInput, "Unknown");
        setUserName(identRes.userName);
        setBusinessName(identRes.businessName);
        setDetectedLocation(identRes.location);
        setStep('confirming');
      }

    } catch (error) {
      const errorTimestamp = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setThoughts(prev => [...prev, { text: "IDENTIFICATION ERROR: " + (error instanceof Error ? error.message : "Connection lost."), timestamp: errorTimestamp }]);
      setTimeout(() => setStep('input'), 4000);
    }
  };

  const handleConfirmLocation = async (isCorrect: boolean) => {
    if (!isCorrect) {
      if (hasRetried) {
        setStep('failed');
        return;
      }

      setStep('identifying');
      setHasRetried(true);
      try {
        const { identifyBusiness } = await import('./services/ai');
        const locationText = `${sessionMetadata.city}, ${sessionMetadata.region}, ${sessionMetadata.country}`;
        const identRes = await identifyBusiness(combinedInput, locationText, sessionMetadata.region);
        
        setUserName(identRes.userName);
        setBusinessName(identRes.businessName);
        setDetectedLocation(identRes.location);
        setStep('confirming');
      } catch (error) {
        console.error("Retry identification error:", error);
        setStep('input');
      }
      return;
    }

    setStep('thinking');
    const timestamp = () => new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setThoughts([
      { text: "Identity confirmed. Initiating deep dive...", timestamp: timestamp() },
      { text: "Opening secure analysis environment...", timestamp: timestamp() },
      { text: `Connecting to discovery nodes for ${businessName}...`, timestamp: timestamp() }
    ]);

    try {
      const addThought = (text: string) => {
        setThoughts(prev => [...prev, { text, timestamp: timestamp() }]);
      };

      const stream = await startResearch(userName, businessName, detectedLocation);
      
      let fullText = '';
      let lastReport: ResearchResult | null = null;
      let toolCallCount = 0;
      
      for await (const chunk of stream) {
        const parts = chunk.candidates?.[0]?.content?.parts || [];
        
        for (const part of parts) {
          if ('text' in part && part.text) {
            fullText += part.text;
          }
          
          if ('executableCode' in part || 'call' in part || ('functionCall' in part)) {
             toolCallCount++;
             addThought(`MILES_ACTION: Deep-web query #${toolCallCount} executing...`);
          }
        }
        
        const thinkingMatches = Array.from(fullText.matchAll(/MILES_THINKING: (.*?)(?:\n|$)/g));
        const currentThoughtTexts = thinkingMatches.map(m => m[1].trim());
        
        setThoughts(prev => {
          const existingTexts = new Set(prev.map(t => t.text));
          const newOnes = currentThoughtTexts
            .filter(t => !existingTexts.has(t))
            .map(t => ({
              text: t,
              timestamp: timestamp()
            }));
          if (newOnes.length === 0) return prev;
          return [...prev, ...newOnes];
        });

        if (fullText.includes('MILES_REPORT:')) {
          const reportParts = fullText.split('MILES_REPORT:');
          const reportPart = reportParts[1];
          if (reportPart) {
            const jsonMatch = reportPart.match(/```json\n([\s\S]*?)\n```/) || reportPart.match(/\{[\s\S]*?\}/);
            if (jsonMatch) {
              try {
                const content = jsonMatch[1] || jsonMatch[0];
                const parsed = JSON.parse(content) as ResearchResult;
                lastReport = parsed;
              } catch (e) {
                console.warn("Partial report parse failed:", e);
              }
            }
          }
        }
      }

      if (lastReport) {
        setResult(lastReport);
        setStep('result');
        try {
          const resDoc = await addDoc(collection(db, 'researches'), {
            userId: user?.uid || null,
            userName,
            businessName,
            ...lastReport,
            sessionMetadata,
            didContinue: false,
            createdAt: serverTimestamp()
          });
          setResearchId(resDoc.id);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'researches');
        }
      } else {
        throw new Error("Miles lost the connection before finalizing the report.");
      }

    } catch (error) {
      const errorTimestamp = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setThoughts(prev => [...prev, { text: "SYSTEM ERROR: " + (error instanceof Error ? error.message : "Neural link severed."), timestamp: errorTimestamp }]);
      setTimeout(() => setStep('input'), 4000);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || !result || isChatLoading) return;

    const userMessage = inputValue;
    setInputValue('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsChatLoading(true);

    try {
      if (researchId) {
        try {
          // Update didContinue flag on first message
          if (messages.length === 0) {
            await setDoc(doc(db, 'researches', researchId), { didContinue: true }, { merge: true });
          }
          
          await addDoc(collection(db, 'researches', researchId, 'messages'), {
            researchId,
            role: 'user',
            content: userMessage,
            createdAt: serverTimestamp()
          });
        } catch (error) {
          console.error("Failed to save user message:", error);
          // Don't throw here to avoid interrupting the chat flow
        }
      }

      const stream = await chatWithMiles(result, messages, userMessage);
      let modelText = '';
      
      setMessages(prev => [...prev, { role: 'model', text: '' }]);
      
      for await (const chunk of stream) {
        const text = chunk.text;
        modelText += text;
        setMessages(prev => {
          const last = prev[prev.length - 1];
          return [...prev.slice(0, -1), { ...last, text: modelText }];
        });
      }

      if (researchId) {
        try {
          await addDoc(collection(db, 'researches', researchId, 'messages'), {
            researchId,
            role: 'model',
            content: modelText,
            createdAt: serverTimestamp()
          });
        } catch (error) {
          console.error("Failed to save model message:", error);
        }
      }
    } catch (error) {
      console.error("Chat error:", error);
    } finally {
      setIsChatLoading(false);
    }
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-2 border-orange-500/20 border-t-orange-500 rounded-full animate-spin" />
          <p className="text-gray-500 font-mono text-[10px] uppercase tracking-[0.3em] animate-pulse">Initializing Neural Link...</p>
        </div>
      </div>
    );
  }

  return (
      <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-orange-500 selection:text-white">
      {/* Background Grids/Effects */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(#1a1a1a_1px,transparent_1px)] [background-size:40px_40px] opacity-20" />
        <div className="absolute top-0 -left-1/4 w-1/2 h-full bg-orange-500/5 blur-[120px] rounded-full" />
        <div className="absolute bottom-0 -right-1/4 w-1/2 h-full bg-blue-500/5 blur-[120px] rounded-full" />
      </div>

      <header className="relative z-10 p-6 flex justify-between items-center max-w-7xl mx-auto">
        <div className="flex items-center gap-2 group cursor-pointer" onClick={() => setStep('input')}>
          <div className="w-10 h-10 border border-white/10 rounded-lg overflow-hidden shadow-[0_0_20px_rgba(234,88,12,0.3)] group-hover:scale-110 transition-transform">
            <img src="/miles_icon.png" alt="Miles Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </div>
          <span className="text-2xl font-bold tracking-tight">Miles</span>
        </div>
        
        <div className="flex items-center gap-6">
          {isAdminUser && (
            <button 
              onClick={() => setStep('admin')}
              className="text-gray-400 hover:text-white transition-colors text-sm font-medium"
            >
              Admin
            </button>
          )}
          <button 
            onClick={() => setStep('feedback')}
            className="text-gray-400 hover:text-white transition-colors text-sm font-medium"
          >
            Feedback
          </button>
          <button 
            onClick={() => setStep('roadmap')}
            className="text-gray-400 hover:text-white transition-colors text-sm font-medium"
          >
            Roadmap
          </button>
          {user && (
            <div className="flex items-center gap-3 bg-white/5 px-4 py-2 rounded-full border border-white/10">
              <span className="text-sm font-medium">{user.displayName}</span>
              {user.photoURL && <img src={user.photoURL} className="w-6 h-6 rounded-full" alt="profile" />}
            </div>
          )}
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-6 py-12">
        <AnimatePresence>
          {step === 'input' && (
            <motion.div 
              key="input"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-4xl mx-auto text-center px-4"
            >
              <h1 className="text-5xl md:text-7xl font-black mb-8 italic tracking-tighter leading-[0.95] text-white">
                What is your <span className="text-orange-500">name</span> and your <span className="text-orange-500">business</span>?
              </h1>
              <p className="text-gray-400 text-xl md:text-2xl mb-12 max-w-2xl mx-auto font-medium">
                I'll give you insights about your business. Give me a minute to dig.
              </p>

              <form onSubmit={handleStartResearch} className="space-y-6 max-w-2xl mx-auto relative">
                <div className="relative group">
                  <input 
                    type="text"
                    placeholder="I'm Kelsi Guidry with Bizer LLC"
                    value={combinedInput}
                    onChange={e => setCombinedInput(e.target.value)}
                    autoFocus
                    className="w-full bg-white/5 border border-white/20 rounded-3xl py-10 pl-8 pr-24 text-2xl focus:outline-none focus:ring-2 focus:ring-orange-500/30 transition-all placeholder:text-gray-700 shadow-2xl shadow-black h-24"
                  />
                  <button 
                    type="submit"
                    disabled={!combinedInput.trim()}
                    className="absolute right-4 top-1/2 -translate-y-1/2 w-16 h-16 bg-orange-600 hover:bg-orange-500 text-white disabled:opacity-30 rounded-2xl transition-all flex items-center justify-center group"
                  >
                    <ArrowRight className="w-8 h-8 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {step === 'feedback' && (
            <FeedbackForm onBack={() => setStep('input')} />
          )}

          {step === 'identifying' && (
            <motion.div 
              key="identifying"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-xl mx-auto h-[40vh] flex flex-col items-center justify-center text-center"
            >
              <Loader2 className="w-12 h-12 text-orange-500 animate-spin mb-6" />
              <h2 className="text-3xl font-bold italic">{hasRetried ? "Wait, Miles is re-calculating..." : "One second..."}</h2>
              <p className="text-gray-500 mt-2">
                {hasRetried 
                  ? `Focusing search on your region (${sessionMetadata.region || 'local records'})...` 
                  : "Miles is checking the records."}
              </p>
            </motion.div>
          )}

          {step === 'thinking' && (
            <motion.div 
              key="thinking"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="max-w-4xl mx-auto h-[70vh] flex flex-col items-center justify-center relative"
            >
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-orange-500/10 blur-[100px] rounded-full animate-pulse" />
              </div>

              <div className="relative z-10 text-center mb-12">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-orange-500/10 border border-orange-500/20 rounded-full text-orange-500 text-[10px] font-bold uppercase tracking-[0.2em] mb-4">
                  <span className="w-1.5 h-1.5 bg-orange-500 rounded-full animate-ping" />
                  Deep Research Mode
                </div>
                <h2 className="text-4xl md:text-6xl font-black italic tracking-tighter text-white mb-2">
                  Miles is <span className="text-orange-500">digging.</span>
                </h2>
                <p className="text-gray-500 font-mono text-xs uppercase tracking-[0.3em]">Neural discovery in progress</p>
              </div>
              
              <div className="w-full max-w-2xl bg-black/60 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 h-96 overflow-y-auto font-mono text-xs overflow-hidden relative group shadow-2xl shadow-black">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-orange-500 to-transparent animate-pulse" />
                
                <div className="flex items-center gap-2 mb-6 text-[10px] text-orange-500/50 uppercase tracking-[0.2em] font-bold">
                  <span className="w-1.5 h-1.5 bg-orange-500 rounded-full animate-pulse" />
                  Real-time Intelligence Stream
                </div>

                <div className="space-y-3">
                  <AnimatePresence initial={false}>
                    {thoughts.map((thought, i) => (
                      <motion.div 
                        key={`${thought.text}-${i}`}
                        initial={{ opacity: 0, x: -20, filter: 'blur(10px)' }}
                        animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                        className="flex gap-4 group/item"
                      >
                        <span className="text-orange-500/30 select-none font-bold">[{thought.timestamp}]</span>
                        <span className="text-gray-400 group-hover/item:text-gray-200 transition-colors">
                          {thought.text}
                        </span>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  <div ref={thoughtsEndRef} />
                </div>

                <div className="absolute bottom-0 left-0 w-full h-12 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
              </div>
            </motion.div>
          )}

          {step === 'failed' && (
            <motion.div 
              key="failed"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-2xl mx-auto"
            >
              <div className="bg-white/5 border border-white/10 rounded-[2.5rem] p-12 text-center relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-20">
                  <Search className="w-32 h-32 text-orange-500 rotate-12" />
                </div>
                
                <div className="w-20 h-20 bg-orange-500/10 rounded-3xl flex items-center justify-center mx-auto mb-8 border border-orange-500/20">
                  <span className="text-4xl">🧐</span>
                </div>
                
                <h2 className="text-4xl font-bold italic mb-4 leading-tight">
                  Miles is scratching his head...
                </h2>
                <p className="text-xl text-gray-400 mb-10 max-w-lg mx-auto leading-relaxed">
                  I couldn't pinpoint your specific records automatically after two attempts. This research is hitting a dead end without more data.
                </p>

                <div className="flex flex-col gap-4 max-w-sm mx-auto">
                  <button 
                    onClick={() => setStep('input')}
                    className="w-full bg-white text-black h-14 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-orange-500 hover:text-white transition-all transform hover:scale-105"
                  >
                    <ArrowRight className="w-5 h-5" />
                    Try with Better Details
                  </button>

                  <button 
                    onClick={handleManualChat}
                    className="w-full bg-white/5 border border-white/10 text-white h-14 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-white/10 transition-all relative group"
                  >
                    <Sparkles className="w-5 h-5 text-orange-500" />
                    Just Chat with Miles
                    <div className="absolute -top-12 left-1/2 -translate-x-1/2 flex flex-col items-center animate-bounce">
                      <span className="text-[10px] font-bold text-orange-500 uppercase tracking-widest whitespace-nowrap mb-1">Talk to me below</span>
                      <ArrowRight className="w-4 h-4 text-orange-500 rotate-90" />
                    </div>
                  </button>
                  
                  <div className="p-6 bg-white/5 border border-white/10 rounded-2xl text-left">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-6 h-6 rounded-full bg-orange-500 flex items-center justify-center">
                        <Sparkles className="w-3 h-3 text-white" />
                      </div>
                      <span className="text-sm font-bold uppercase tracking-wider text-orange-500">Pro Tip</span>
                    </div>
                    <p className="text-sm text-gray-400">
                      Try adding your full state, city, or even a specific street name. The more specific you are, the faster I can dig up the gold!
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-12 text-center flex flex-col items-center">
                <div className="w-px h-12 bg-gradient-to-b from-orange-500 to-transparent mb-6" />
                <p className="text-orange-500 font-mono text-xs uppercase tracking-[0.3em] mb-4">Want me to keep digging?</p>
                <div className="flex items-center gap-2 text-gray-500 group cursor-pointer" onClick={() => setStep('input')}>
                  <span>Return to Home</span>
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </motion.div>
          )}

          {step === 'confirming' && (
            <motion.div 
              key="confirming"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-xl mx-auto"
            >
              <div className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-xl text-center">
                <div className="w-16 h-16 bg-orange-500/10 border border-orange-500/20 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <Search className="w-8 h-8 text-orange-500" />
                </div>
                <h2 className="text-3xl font-bold italic mb-2">Miles found a lead.</h2>
                <p className="text-gray-400 mb-8">
                  Is this <span className="text-white font-bold">{businessName}</span> in <span className="text-orange-500 font-bold">{detectedLocation}</span>?
                </p>

                <div className="grid grid-cols-2 gap-4">
                  <button 
                    onClick={() => handleConfirmLocation(false)}
                    className="py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl font-medium transition-all"
                  >
                    No, that's not me
                  </button>
                  <button 
                    onClick={() => handleConfirmLocation(true)}
                    className="py-4 bg-orange-600 hover:bg-orange-500 text-white font-bold rounded-2xl transition-all shadow-xl shadow-orange-900/20"
                  >
                    Yes, Miles—let's go
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {step === 'admin' && isAdminUser && (
            <motion.div 
              key="admin"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-6xl mx-auto px-4 py-12"
            >
              <div className="flex justify-between items-center mb-12">
                <div>
                  <h1 className="text-4xl font-black italic text-white mb-2">Admin Dashboard</h1>
                  <p className="text-gray-400">Manage the product roadmap and user insights.</p>
                </div>
                <button 
                  onClick={() => setStep('input')}
                  className="px-6 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all text-sm font-medium"
                >
                  Back to App
                </button>
              </div>

              <div className="grid lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-6">
                  <div className="flex justify-between items-center bg-white/5 p-6 rounded-3xl border border-white/10">
                    <h2 className="text-xl font-bold italic">Roadmap Items</h2>
                    <button 
                      onClick={() => setEditingCard({ title: '', status: 'COMING SOON', description: '', iconName: 'Sparkles', order: roadmapCards.length + 1 })}
                      className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 transition-all"
                    >
                      <Plus className="w-4 h-4" /> Add Card
                    </button>
                  </div>

                  <div className="grid gap-4">
                    {roadmapCards.map((card) => (
                      <div key={card.id} className="bg-white/5 border border-white/10 rounded-2xl p-6 flex justify-between items-center">
                        <div className="flex gap-4 items-center">
                          <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center text-gray-400">
                             {card.iconName === 'Sparkles' && <Sparkles className="w-5 h-5" />}
                             {card.iconName === 'Building2' && <Building2 className="w-5 h-5" />}
                             {card.iconName === 'Send' && <Send className="w-5 h-5" />}
                             {card.iconName === 'LogIn' && <LogIn className="w-5 h-5" />}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-bold italic">{card.title}</h3>
                              <span className="text-[9px] px-2 py-0.5 bg-white/10 rounded-full text-gray-400 uppercase font-black">{card.status}</span>
                            </div>
                            <p className="text-xs text-gray-500 line-clamp-1">{card.description}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => setEditingCard(card)}
                            className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-all"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDeleteCard(card.id)}
                            className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-red-500 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-6">
                  {editingCard && (
                    <motion.div 
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="bg-white/5 border border-white/10 rounded-3xl p-8"
                    >
                      <div className="flex justify-between items-center mb-8">
                        <h2 className="text-xl font-bold italic">{editingCard.id ? 'Edit Card' : 'New Card'}</h2>
                        <button onClick={() => setEditingCard(null)} className="text-gray-500 hover:text-white"><X className="w-5 h-5" /></button>
                      </div>

                      <form onSubmit={handleSaveRoadmapCard} className="space-y-4">
                        <div>
                          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Title</label>
                          <input 
                            type="text" 
                            value={editingCard.title}
                            onChange={e => setEditingCard({ ...editingCard, title: e.target.value })}
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm focus:border-orange-500/50 transition-all outline-none"
                            placeholder="Feature Name"
                            required
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Status</label>
                          <input 
                            type="text" 
                            value={editingCard.status}
                            onChange={e => setEditingCard({ ...editingCard, status: e.target.value })}
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm focus:border-orange-500/50 transition-all outline-none"
                            placeholder="e.g. LIVE, Q4 2024"
                            required
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Description</label>
                          <textarea 
                            value={editingCard.description}
                            onChange={e => setEditingCard({ ...editingCard, description: e.target.value })}
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm focus:border-orange-500/50 transition-all outline-none min-h-[100px] resize-none"
                            placeholder="What does it do?"
                            required
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Icon</label>
                            <select 
                              value={editingCard.iconName}
                              onChange={e => setEditingCard({ ...editingCard, iconName: e.target.value })}
                              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none"
                            >
                              <option value="Sparkles">Sparkles</option>
                              <option value="Building2">Building</option>
                              <option value="Send">Send</option>
                              <option value="LogIn">Power</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Order</label>
                            <input 
                              type="number" 
                              value={editingCard.order}
                              onChange={e => setEditingCard({ ...editingCard, order: parseInt(e.target.value) })}
                              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none"
                              required
                            />
                          </div>
                        </div>
                        <button 
                          type="submit"
                          className="w-full py-3 bg-white text-black font-bold rounded-xl mt-4 hover:bg-gray-100 transition-all flex items-center justify-center gap-2"
                        >
                          <Save className="w-4 h-4" /> Save Changes
                        </button>
                      </form>
                    </motion.div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {step === 'roadmap' && (
            <motion.div 
              key="roadmap"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-4xl mx-auto"
            >
              <div className="text-center mb-12">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-orange-500/10 border border-orange-500/20 rounded-full text-orange-500 text-[10px] font-bold uppercase tracking-[0.2em] mb-4">
                  Roadmap
                </div>
                <h1 className="text-5xl md:text-7xl font-black italic tracking-tighter text-white mb-6">
                  Coming <span className="text-orange-500">Soon.</span>
                </h1>
                <p className="text-gray-400 text-xl max-w-2xl mx-auto">
                  We're building the ultimate growth engine for small businesses. 
                  Here's what Miles is learning next.
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-6 mb-12">
                {Array.isArray(roadmapCards) && roadmapCards.length > 0 ? roadmapCards.map((feature, i) => (
                  <div key={i} className="bg-white/5 border border-white/10 rounded-3xl p-8 hover:bg-white/10 transition-all group">
                    <div className="flex justify-between items-start mb-6">
                      <div className="w-12 h-12 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                        {feature.iconName === 'Sparkles' && <Sparkles className="w-6 h-6 text-emerald-500" />}
                        {feature.iconName === 'Building2' && <Building2 className="w-6 h-6 text-orange-500" />}
                        {feature.iconName === 'Send' && <Send className="w-6 h-6 text-orange-500" />}
                        {feature.iconName === 'LogIn' && <LogIn className="w-6 h-6 text-orange-500" />}
                      </div>
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border",
                        feature.status === 'LIVE' ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500" : "bg-white/5 border-white/10 text-gray-500"
                      )}>
                        {feature.status}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold italic mb-2 tracking-tight">{feature.title}</h3>
                    <p className="text-gray-400 text-sm leading-relaxed">{feature.description}</p>
                  </div>
                )) : (
                  <div className="col-span-2 text-center py-20 bg-white/5 border border-white/10 rounded-3xl italic text-gray-500">
                    Miles is dreaming up the future...
                  </div>
                )}
              </div>

              <div className="flex justify-center gap-4">
                <button 
                  onClick={() => setStep(result ? 'result' : 'input')}
                  className="px-8 py-4 bg-white/10 text-white font-bold rounded-2xl hover:bg-white/20 transition-all flex items-center gap-2 group"
                >
                  <ChevronRight className="w-5 h-5 rotate-180 group-hover:-translate-x-1 transition-transform" />
                  Take me back
                </button>
                {!user && (
                   <button 
                    onClick={() => signInWithGoogle().catch(err => {
                      console.error("Sign in failed:", err);
                      // Fallback: stay on roadmap if sign in fails/cancels
                      setStep('roadmap');
                    })}
                    className="px-8 py-4 bg-white text-black font-bold rounded-2xl hover:bg-gray-100 transition-all flex items-center gap-2"
                  >
                    Sign In
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {step === 'result' && result && (
            <motion.div 
              key="result"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="grid lg:grid-cols-[1.2fr_1fr] gap-8 items-start"
            >
              {/* Analysis Display */}
              <div className="space-y-8">
                <div className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-xl">
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <h2 className="text-4xl font-bold italic tracking-tight">{businessName}</h2>
                      <p className="text-orange-500 font-mono text-xs uppercase tracking-widest mt-1">Founders: {userName}</p>
                    </div>
                    <div className="px-4 py-1 bg-orange-500/10 border border-orange-500/20 rounded-full text-orange-500 text-xs font-bold uppercase tracking-widest">
                      {result.stage}
                    </div>
                  </div>

                  <div className="prose prose-invert max-w-none text-gray-300 leading-relaxed mb-8">
                    <ReactMarkdown>{result.findings}</ReactMarkdown>
                  </div>

                  {result?.sources && Array.isArray(result.sources) && result.sources.length > 0 && (
                    <div className="mb-8 space-y-4">
                      <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-orange-500/50 flex items-center gap-3">
                        <div className="flex-1 h-px bg-orange-500/10" />
                        Intelligence Found
                        <div className="flex-1 h-px bg-orange-500/10" />
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {result.sources.map((source, i) => (
                          <motion.div 
                            key={i} 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.1 }}
                            className="flex items-start gap-4 p-4 bg-white/2 border border-white/5 rounded-2xl group hover:border-orange-500/30 hover:bg-white/5 transition-all cursor-default"
                          >
                            <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                               {source?.type === 'state' && <Building2 className="w-5 h-5 text-orange-500" />}
                               {source?.type === 'social' && <Twitter className="w-5 h-5 text-orange-500" />}
                               {source?.type === 'web' && <Search className="w-5 h-5 text-orange-500" />}
                               {source?.type === 'reviews' && <Sparkles className="w-5 h-5 text-orange-500" />}
                               {source?.type === 'other' && <Search className="w-5 h-5 text-orange-500" />}
                            </div>
                            <div className="min-w-0">
                              <div className="text-[10px] font-bold text-orange-500/70 uppercase tracking-widest mb-1">{source?.type}</div>
                              <div className="text-sm font-bold text-gray-200 truncate">{source?.name}</div>
                              <div className="text-xs text-gray-500 line-clamp-1 mt-1 font-mono italic">"{source?.details}"</div>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <h3 className="text-sm font-bold uppercase tracking-widest text-emerald-500 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                        Assets (Working)
                      </h3>
                      <ul className="space-y-3">
                        {result?.whatIsWorking?.map((item, i) => (
                          <li key={i} className="flex gap-3 text-sm text-gray-400">
                            <span className="text-emerald-500/50">✦</span>
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-4">
                      <h3 className="text-sm font-bold uppercase tracking-widest text-rose-500 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-rose-500 rounded-full" />
                        Leaks (To Fix)
                      </h3>
                      <ul className="space-y-3">
                        {result?.whatIsNotWorking?.map((item, i) => (
                          <li key={i} className="flex gap-3 text-sm text-gray-400">
                            <span className="text-rose-500/50">✧</span>
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-orange-600 to-orange-800 rounded-3xl p-8 shadow-2xl shadow-orange-900/20">
                  <h3 className="text-2xl font-bold mb-4 italic">Miles' Executive Summary: Top 3 Fixes</h3>
                  <div className="space-y-3">
                    {result?.top3Fixes?.map((fix, i) => (
                      <div key={i} className="flex items-center gap-4 bg-white/10 backdrop-blur-sm rounded-2xl p-4 border border-white/10">
                        <div className="w-8 h-8 rounded-full bg-white text-orange-600 flex items-center justify-center font-bold text-sm shrink-0">
                          {i + 1}
                        </div>
                        <span className="font-medium">{fix}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-8 flex gap-4">
                    {!user ? (
                      <button 
                        onClick={() => setStep('roadmap')}
                        className="flex-1 bg-white text-black font-bold py-4 rounded-2xl hover:bg-gray-100 transition-all flex items-center justify-center gap-2"
                      >
                        Create Free Account
                      </button>
                    ) : (
                      <button className="flex-1 bg-white text-black font-bold py-4 rounded-2xl hover:bg-gray-100 transition-all flex items-center justify-center gap-2">
                        Hire Miles
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Chat Interface */}
              <div className="flex flex-col h-[600px] bg-white/5 border border-white/10 rounded-3xl overflow-hidden sticky top-8">
                <div className="p-4 border-b border-white/10 bg-white/5 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg overflow-hidden shadow-lg border border-white/10">
                    <img src="/miles_icon.png" alt="Miles" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm leading-none">Miles Chat</h4>
                    <span className="text-[10px] text-gray-500 uppercase tracking-widest font-mono">Real-time deep dive</span>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide">
                  {messages.length === 0 && (
                    <div className="text-center py-12 px-8">
                      <p className="text-gray-500 text-sm italic">
                        "Ask me anything about these findings. Should we dive into the operations, marketing, or your local competitors?"
                      </p>
                    </div>
                  )}
                  {messages.map((msg, i) => (
                    <div key={i} className={cn(
                      "flex",
                      msg.role === 'user' ? "justify-end" : "justify-start"
                    )}>
                      <div className={cn(
                        "max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed",
                        msg.role === 'user' 
                          ? "bg-orange-600 text-white rounded-tr-none" 
                          : "bg-white/5 border border-white/10 text-gray-300 rounded-tl-none"
                      )}>
                        <div className="prose prose-invert prose-sm">
                          <ReactMarkdown>{msg.text}</ReactMarkdown>
                        </div>
                      </div>
                    </div>
                  ))}
                  {isChatLoading && (
                    <div className="flex justify-start">
                      <div className="bg-white/5 border border-white/10 p-4 rounded-2xl rounded-tl-none flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                        <span className="text-xs text-gray-500 animate-pulse uppercase tracking-widest">Miles is typing...</span>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form onSubmit={handleSendMessage} className="p-4 bg-white/5 border-t border-white/10">
                  <div className="relative group">
                    <input 
                      type="text"
                      placeholder="Ask Miles something..."
                      value={inputValue}
                      onChange={e => setInputValue(e.target.value)}
                      className="w-full bg-white/5 border border-white/20 rounded-2xl py-4 pl-4 pr-12 focus:outline-none focus:ring-1 focus:ring-orange-500/50 transition-all placeholder:text-gray-600"
                    />
                    <button 
                      type="submit"
                      disabled={!inputValue.trim() || isChatLoading}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-orange-600 hover:bg-orange-500 disabled:opacity-50 rounded-xl transition-all"
                    >
                      <Send className="w-5 h-5 text-white" />
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="relative z-10 max-w-7xl mx-auto px-6 py-12 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-8">
        <div className="text-gray-500 text-sm flex items-center gap-2">
          © {new Date().getFullYear()} Bizer LLC. | Built by a small business, for small business.
        </div>
        <div className="flex items-center gap-6">
          <button 
            onClick={() => setStep('roadmap')}
            className="text-gray-500 hover:text-white transition-colors text-sm"
          >
            Roadmap
          </button>
          <a href="#" className="text-gray-500 hover:text-white transition-colors"><Twitter className="w-5 h-5" /></a>
          <a href="#" className="text-gray-500 hover:text-white transition-colors"><Github className="w-5 h-5" /></a>
        </div>
      </footer>
    </div>
  );
}
