/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Moon, 
  Plus, 
  Search, 
  MapPin, 
  Check, 
  X, 
  MessageSquare, 
  Send,
  ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Mosque, Feedback } from './types';
import { supabase } from './supabaseClient';

export default function App() {
  const [mosques, setMosques] = useState<Mosque[]>([]);
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [expandedMosqueId, setExpandedMosqueId] = useState<string | null>(null);
  
  // Form states
  const [showAddForm, setShowAddForm] = useState(false);
  const [newMosque, setNewMosque] = useState<Partial<Mosque>>({
    name: '',
    address: '',
    contributor: '',
    menu: '',
    mapsUrl: '',
  });
  
  const [feedbackName, setFeedbackName] = useState('');
  const [feedbackText, setFeedbackText] = useState('');

  // Fetch initial data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [mosquesRes, feedbacksRes] = await Promise.all([
          fetch('/api/mosques'),
          fetch('/api/feedbacks')
        ]);
        const mosquesData = await mosquesRes.json();
        const feedbacksData = await feedbacksRes.json();
        setMosques(mosquesData);
        setFeedbacks(feedbacksData);
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();

    // Real-time subscriptions
    const mosqueChannel = supabase
      .channel('mosque-changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'mosques' }, 
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setMosques(prev => [payload.new as Mosque, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setMosques(prev => prev.map(m => m.id === payload.new.id ? payload.new as Mosque : m));
          } else if (payload.eventType === 'DELETE') {
            setMosques(prev => prev.filter(m => m.id === payload.old.id));
          }
        }
      )
      .subscribe();

    const feedbackChannel = supabase
      .channel('feedback-changes')
      .on('postgres_changes', 
        { event: 'INSERT', schema: 'public', table: 'feedbacks' }, 
        (payload) => {
          setFeedbacks(prev => [payload.new as Feedback, ...prev]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(mosqueChannel);
      supabase.removeChannel(feedbackChannel);
    };
  }, []);

  const filteredMosques = useMemo(() => {
    return mosques.filter(m => 
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      m.address.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [mosques, searchTerm]);

  const handleVerify = async (id: string, type: 'correct' | 'incorrect') => {
    try {
      await fetch(`/api/mosques/${id}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type })
      });
      
      setMosques(prev => prev.map(m => {
        if (m.id === id) {
          return {
            ...m,
            verifiedCount: type === 'correct' ? m.verifiedCount + 1 : m.verifiedCount,
            incorrectCount: type === 'incorrect' ? m.incorrectCount + 1 : m.incorrectCount,
          };
        }
        return m;
      }));
    } catch (error) {
      console.error("Error verifying:", error);
    }
  };

  const handleAddMosque = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMosque.name || !newMosque.address) return;
    
    const mosque: Mosque = {
      id: Date.now().toString(),
      name: newMosque.name || '',
      address: newMosque.address || '',
      contributor: newMosque.contributor || 'অজ্ঞাত',
      menu: newMosque.menu || 'তথ্য নেই',
      mapsUrl: newMosque.mapsUrl || 'https://www.google.com/maps',
      verifiedCount: 0,
      incorrectCount: 0,
    };
    
    try {
      await fetch('/api/mosques', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mosque)
      });
      setMosques([mosque, ...mosques]);
      setShowAddForm(false);
      setNewMosque({ name: '', address: '', contributor: '', menu: '', mapsUrl: '' });
    } catch (error) {
      console.error("Error adding mosque:", error);
    }
  };

  const handleAddFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackName || !feedbackText) return;
    
    const feedback: Feedback = {
      id: Date.now().toString(),
      userName: feedbackName,
      comment: feedbackText,
      timestamp: new Date().toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }),
    };
    
    try {
      await fetch('/api/feedbacks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(feedback)
      });
      setFeedbacks([feedback, ...feedbacks]);
      setFeedbackName('');
      setFeedbackText('');
    } catch (error) {
      console.error("Error adding feedback:", error);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 font-sans text-slate-900 pb-12">
      {/* Header */}
      <header className="bg-gradient-to-r from-emerald-700 to-emerald-600 text-white py-8 px-4 shadow-lg relative overflow-hidden">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4">
            <div className="bg-white/20 p-3 rounded-full backdrop-blur-sm">
              <Moon className="w-8 h-8 text-yellow-300 fill-yellow-300" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">মিরগীডাঙ্গা ইফতার ট্র্যাকার ২০২৬</h1>
              <div className="flex items-center gap-2">
                <p className="text-emerald-100 opacity-90">মিরগীডাঙ্গার সকল মসজিদের ইফতার আপডেট</p>
                <span className="hidden md:inline text-white/40">•</span>
                <span className="bg-white/10 text-white text-[10px] px-2 py-0.5 rounded-full border border-white/20 font-bold">
                  পরিকল্পনায়: মো ফরহাদ
                </span>
              </div>
            </div>
          </div>
          <button 
            onClick={() => setShowAddForm(true)}
            className="bg-yellow-400 hover:bg-yellow-500 text-emerald-900 font-bold py-3 px-6 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 active:scale-95"
          >
            <Plus className="w-5 h-5" />
            নতুন তথ্য যোগ করুন
          </button>
        </div>
        {/* Decorative elements */}
        <div className="absolute top-[-20%] right-[-5%] w-64 h-64 bg-white/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-[-10%] left-[-5%] w-48 h-48 bg-emerald-900/20 rounded-full blur-2xl"></div>
      </header>

      <main className="max-w-4xl mx-auto px-4 -mt-6">
        {/* Search Box */}
        <div className="relative mb-8">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <Search className="w-5 h-5 text-slate-400" />
          </div>
          <input
            type="text"
            placeholder="মসজিদ বা এলাকার নাম লিখে খুঁজুন..."
            className="w-full bg-white border-none shadow-xl rounded-2xl py-4 pl-12 pr-4 focus:ring-2 focus:ring-emerald-500 transition-all outline-none text-lg"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Add Mosque Form Modal */}
        <AnimatePresence>
          {showAddForm && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            >
              <motion.div 
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, y: 20 }}
                className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden"
              >
                <div className="bg-emerald-600 p-6 text-white flex justify-between items-center">
                  <h2 className="text-xl font-bold">নতুন মসজিদের তথ্য যোগ করুন</h2>
                  <button onClick={() => setShowAddForm(false)} className="hover:bg-white/20 p-1 rounded-full transition-colors">
                    <X className="w-6 h-6" />
                  </button>
                </div>
                <form onSubmit={handleAddMosque} className="p-6 space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">মসজিদের নাম *</label>
                    <input 
                      required
                      type="text" 
                      className="w-full border border-slate-200 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 outline-none"
                      value={newMosque.name}
                      onChange={e => setNewMosque({...newMosque, name: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">ঠিকানা/এলাকা *</label>
                    <input 
                      required
                      type="text" 
                      className="w-full border border-slate-200 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 outline-none"
                      value={newMosque.address}
                      onChange={e => setNewMosque({...newMosque, address: e.target.value})}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">আপনার নাম</label>
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 outline-none"
                        value={newMosque.contributor}
                        onChange={e => setNewMosque({...newMosque, contributor: e.target.value})}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">গুগল ম্যাপ লিঙ্ক (ঐচ্ছিক)</label>
                      <input 
                        type="url" 
                        placeholder="https://maps.google.com/..."
                        className="w-full border border-slate-200 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 outline-none"
                        value={newMosque.mapsUrl}
                        onChange={e => setNewMosque({...newMosque, mapsUrl: e.target.value})}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">ইফতার মেনু</label>
                    <textarea 
                      rows={3}
                      className="w-full border border-slate-200 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 outline-none"
                      value={newMosque.menu}
                      onChange={e => setNewMosque({...newMosque, menu: e.target.value})}
                    ></textarea>
                  </div>
                  <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-4 rounded-xl shadow-lg transition-all active:scale-[0.98]">
                    তথ্য জমা দিন
                  </button>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mosque Cards Grid */}
        <div className="grid gap-6 mb-12">
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4"></div>
              <p className="text-slate-500">তথ্য লোড হচ্ছে...</p>
            </div>
          ) : filteredMosques.length > 0 ? (
            filteredMosques.map((mosque) => (
              <motion.div 
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                key={mosque.id} 
                className="bg-white rounded-3xl shadow-md hover:shadow-xl transition-shadow overflow-hidden border border-slate-100"
              >
                <div className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-slate-900 mb-1">{mosque.name}</h3>
                      <div className="flex items-center text-slate-500 text-sm gap-1">
                        <MapPin className="w-4 h-4" />
                        {mosque.address}
                      </div>
                    </div>
                    <span className="text-xs bg-slate-100 text-slate-600 px-3 py-1 rounded-full font-medium">
                      সংযোজনকারী: {mosque.contributor}
                    </span>
                  </div>

                  <div className="grid md:grid-cols-1 gap-4 mb-6">
                    <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-2xl">
                      <div className="flex items-center gap-2 text-emerald-700 font-bold mb-2">
                        <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                        ইফতার মেনু
                      </div>
                      <p className="text-emerald-900 leading-relaxed">{mosque.menu}</p>
                    </div>
                  </div>

                  {/* Google Map Embed Toggle */}
                  <div className="mb-6">
                    <button 
                      onClick={() => setExpandedMosqueId(expandedMosqueId === mosque.id ? null : mosque.id)}
                      className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-emerald-600 transition-colors mb-2"
                    >
                      <MapPin className="w-4 h-4" />
                      {expandedMosqueId === mosque.id ? 'ম্যাপ লুকান' : 'ম্যাপে লোকেশন দেখুন'}
                    </button>
                    
                    <AnimatePresence>
                      {expandedMosqueId === mosque.id && (
                        <motion.div 
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="rounded-2xl overflow-hidden border border-slate-200 h-48 md:h-64"
                        >
                          <iframe
                            width="100%"
                            height="100%"
                            frameBorder="0"
                            style={{ border: 0 }}
                            src={`https://maps.google.com/maps?q=${encodeURIComponent(mosque.name + " " + mosque.address)}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
                            allowFullScreen
                          ></iframe>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-50">
                    <a 
                      href={mosque.mapsUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                      গুগল ম্যাপে লোকেশন দেখুন
                    </a>

                    <div className="flex items-center gap-3">
                      <button 
                        onClick={() => handleVerify(mosque.id, 'correct')}
                        className="flex items-center gap-2 bg-emerald-100 hover:bg-emerald-200 text-emerald-700 px-4 py-2 rounded-xl transition-all active:scale-95"
                      >
                        <Check className="w-4 h-4" />
                        সঠিক ({mosque.verifiedCount})
                      </button>
                      <button 
                        onClick={() => handleVerify(mosque.id, 'incorrect')}
                        className="flex items-center gap-2 bg-red-100 hover:bg-red-200 text-red-700 px-4 py-2 rounded-xl transition-all active:scale-95"
                      >
                        <X className="w-4 h-4" />
                        ভুল ({mosque.incorrectCount})
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))
          ) : (
            <div className="text-center py-12 bg-white rounded-3xl shadow-sm border border-dashed border-slate-200">
              <p className="text-slate-500">কোন মসজিদ খুঁজে পাওয়া যায়নি।</p>
            </div>
          )}
        </div>

        {/* Feedback Section */}
        <section className="mb-12">
          <div className="flex items-center gap-3 mb-6">
            <MessageSquare className="w-6 h-6 text-emerald-600" />
            <h2 className="text-2xl font-bold text-slate-900">ব্যবহারকারীদের মতামত</h2>
          </div>

          <div className="grid gap-4 mb-8">
            {feedbacks.map((f) => (
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                key={f.id} 
                className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100"
              >
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold text-emerald-700">{f.userName}</span>
                  <span className="text-xs text-slate-400">{f.timestamp}</span>
                </div>
                <p className="text-slate-700 italic">"{f.comment}"</p>
              </motion.div>
            ))}
          </div>

          <div className="bg-white p-6 rounded-3xl shadow-lg border border-slate-100">
            <h3 className="text-lg font-bold mb-4 text-slate-800">আপনার মতামত দিন</h3>
            <form onSubmit={handleAddFeedback} className="space-y-4">
              <input
                required
                type="text"
                placeholder="আপনার নাম"
                className="w-full border border-slate-200 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 outline-none"
                value={feedbackName}
                onChange={e => setFeedbackName(e.target.value)}
              />
              <textarea
                required
                placeholder="আপনার মতামত লিখুন..."
                rows={3}
                className="w-full border border-slate-200 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 outline-none"
                value={feedbackText}
                onChange={e => setFeedbackText(e.target.value)}
              ></textarea>
              <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 active:scale-[0.98]">
                <Send className="w-5 h-5" />
                মতামত পাঠান
              </button>
            </form>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-12 px-4 text-center">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-center gap-2 text-xl font-bold mb-4">
            <Moon className="w-6 h-6 text-yellow-400 fill-yellow-400" />
            মিরগীডাঙ্গা ইফতার ট্র্যাকার ২০২৬
          </div>
          <p className="text-slate-400 max-w-md mx-auto mb-6">
            মিরগীডাঙ্গা এলাকার সকল মসজিদের ইফতার সংক্রান্ত তথ্য এক জায়গায়।
          </p>
          <div className="bg-red-900/30 border border-red-800/50 p-4 rounded-2xl inline-block max-w-lg">
            <p className="text-red-200 text-sm mb-2">
              <span className="font-bold">সতর্কবার্তা:</span> এখানে দেওয়া তথ্য ব্যবহারকারীদের দেওয়া। ইফতারের আগে নিজ দায়িত্বে যাচাই করুন।
            </p>
            <p className="text-amber-200/80 text-[10px] uppercase tracking-wider">
              প্রতিদিন রাত ৮টায় মসজিদের সকল তথ্য স্বয়ংক্রিয়ভাবে মুছে ফেলা হয়।
            </p>
          </div>
          <div className="mt-8 pt-8 border-t border-slate-800 text-slate-500 text-sm">
            © ২০২৬ মিরগীডাঙ্গা কমিউনিটি। সর্বস্বত্ব সংরক্ষিত।
          </div>
        </div>
      </footer>
    </div>
  );
}
