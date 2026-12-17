import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import apiClient from '../api/axiosClient';
import { Button } from '../components/ui';
import { Scissors, ArrowRight, Star, Shield, Truck, Ruler, Sparkles, ChevronDown } from 'lucide-react';

const FEATURES = [
  { icon: Ruler, title: 'Custom Measurements', desc: 'Precision measurement profiles for every garment type with immutable order snapshots.' },
  { icon: Sparkles, title: 'Hybrid Catalog', desc: 'Browse pre-designed patterns or commission fully custom pieces from our artisans.' },
  { icon: Shield, title: 'Secure UPI Payments', desc: 'Pay via UPI with screenshot verification or in-store cash. Full receipt and balance tracking.' },
  { icon: Truck, title: 'Real-time Order Tracking', desc: 'Follow your garment through Cutting → Stitching → Finishing → Quality Check → Delivery.' },
];

const TESTIMONIALS = [
  { name: 'Priya Sharma', text: 'The measurement system is incredible. My blouse fits perfectly without a single alteration!', rating: 5 },
  { name: 'Anjali Verma', text: 'Ordered three lehengas for the wedding season. The online tracking kept me stress-free throughout.', rating: 5 },
  { name: 'Meera Patel', text: 'Best tailor shop experience ever. The catalog has hundreds of designs and pricing is transparent.', rating: 5 },
];

export default function LandingPage() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [designs, setDesigns] = useState([]);

  useEffect(() => {
    apiClient.get('/designs?limit=6').then(r => setDesigns(r.data?.data?.designs || [])).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      {/* Nav */}
      <nav className="fixed top-0 inset-x-0 z-50 border-b border-slate-800/60 bg-slate-950/70 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center shadow-lg shadow-amber-500/25">
              <Scissors className="w-4.5 h-4.5 text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <span className="font-serif text-lg font-bold text-amber-100">TSMS Boutique</span>
            </div>
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/catalog" className="hidden sm:block text-slate-400 hover:text-amber-300 text-sm font-medium transition-colors">Catalog</Link>
            {user ? (
              <Button onClick={() => navigate(isAdmin ? '/admin' : '/dashboard')} size="sm">
                {isAdmin ? 'Admin Portal' : 'My Portal'} <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login">
                  <Button variant="ghost" size="sm">Sign In</Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Get Started <ArrowRight className="w-3.5 h-3.5" /></Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative pt-32 pb-24 px-4 overflow-hidden">
        {/* Background */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-32 -right-32 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl" />
          <div className="absolute top-1/2 -left-32 w-80 h-80 bg-purple-500/8 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-64 h-64 bg-amber-400/5 rounded-full blur-2xl" />
        </div>

        <div className="relative max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold uppercase tracking-wider mb-8">
            <Sparkles className="w-3.5 h-3.5" />
            Premium Custom Tailoring Since 2010
          </div>

          <h1 className="text-5xl sm:text-6xl md:text-7xl font-serif font-bold text-transparent bg-clip-text bg-gradient-to-br from-amber-200 via-yellow-100 to-amber-500 leading-tight mb-6">
            Your Perfect Fit,<br />Crafted with Precision
          </h1>

          <p className="text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed mb-12">
            Custom measurements, hand-crafted garments, and transparent order tracking — all in one boutique management system.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/catalog">
              <Button size="xl" variant="primary">
                Browse Catalog <ArrowRight className="w-5 h-5" />
              </Button>
            </Link>
            <Link to="/register">
              <Button size="xl" variant="outline">
                Start Your Journey
              </Button>
            </Link>
          </div>

          {/* Stats */}
          <div className="mt-20 grid grid-cols-3 gap-8 max-w-lg mx-auto">
            {[['2000+', 'Happy Clients'], ['34', 'Garment Types'], ['4.9★', 'Rating']].map(([val, lab]) => (
              <div key={lab} className="text-center">
                <div className="text-2xl font-serif font-bold text-amber-300">{val}</div>
                <div className="text-xs text-slate-500 mt-1">{lab}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-4 bg-slate-950/40">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-slate-100 mb-4">Why Choose TSMS?</h2>
            <p className="text-slate-400 max-w-xl mx-auto">We combine traditional craftsmanship with modern management tools for a seamless experience.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50 hover:border-amber-500/30 hover:-translate-y-1 transition-all duration-300 group">
                <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-4 group-hover:bg-amber-500/20 transition-colors">
                  <Icon className="w-5 h-5 text-amber-400" />
                </div>
                <h3 className="font-semibold text-slate-100 mb-2">{title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Designs */}
      {designs.length > 0 && (
        <section className="py-20 px-4">
          <div className="max-w-6xl mx-auto">
            <div className="flex items-center justify-between mb-10">
              <h2 className="text-3xl font-serif font-bold text-slate-100">Featured Designs</h2>
              <Link to="/catalog" className="text-amber-400 hover:text-amber-300 text-sm font-medium flex items-center gap-1 transition-colors">
                View all <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {designs.slice(0, 6).map(d => (
                <DesignCard key={d.id} design={d} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Testimonials */}
      <section className="py-20 px-4 bg-slate-950/40">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-serif font-bold text-slate-100 mb-4">Client Stories</h2>
          </div>
          <div className="grid sm:grid-cols-3 gap-6">
            {TESTIMONIALS.map(t => (
              <div key={t.name} className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                <div className="flex gap-0.5 mb-3">
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 text-amber-400 fill-amber-400" />
                  ))}
                </div>
                <p className="text-slate-300 text-sm leading-relaxed mb-4">"{t.text}"</p>
                <div className="text-xs font-semibold text-amber-300">— {t.name}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-4">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-4xl font-serif font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-amber-500 mb-6">
            Ready for Your Custom Garment?
          </h2>
          <p className="text-slate-400 mb-10">Create your account and place your first order in minutes.</p>
          <Link to="/register">
            <Button size="xl">Get Started Today <ArrowRight className="w-5 h-5" /></Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-8 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-amber-400" />
            <span className="text-slate-400 text-sm">TSMS Boutique — Tailor Shop Management System</span>
          </div>
          <div className="text-slate-500 text-xs">© 2024 TSMS. All rights reserved.</div>
        </div>
      </footer>
    </div>
  );
}

function DesignCard({ design }) {
  const navigate = useNavigate();
  return (
    <div
      onClick={() => navigate('/catalog')}
      className="rounded-2xl bg-slate-800/50 border border-slate-700/50 hover:border-amber-500/30 hover:-translate-y-1 transition-all duration-300 cursor-pointer overflow-hidden group"
    >
      <div className="h-48 bg-gradient-to-br from-slate-700 to-slate-800 relative overflow-hidden">
        {design.images?.[0] ? (
          <img src={design.images[0]} alt={design.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Scissors className="w-10 h-10 text-slate-600" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent" />
      </div>
      <div className="p-4">
        <div className="text-xs text-amber-400 font-semibold uppercase tracking-wider mb-1">{design.subcategory?.name || design.category?.name}</div>
        <h3 className="font-semibold text-slate-100 mb-1 truncate">{design.name}</h3>
        <div className="text-amber-300 font-bold">₹{Number(design.stitchingPrice).toLocaleString()}</div>
      </div>
    </div>
  );
}
