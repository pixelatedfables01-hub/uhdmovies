import { Check, Crown, Zap, Shield, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import toast from "react-hot-toast";

export default function MembershipView() {
  const { t } = useTranslation();
  const [selectedPlan, setSelectedPlan] = useState<number | null>(null);

  const plans = [
    {
      id: 1,
      name: "1 Month",
      price: "$4.99",
      period: "/month",
      features: [
        "Ad-Free Streaming",
        "HD & 4K Quality",
        "Watch on Any Device",
        "Cancel Anytime",
      ],
      color: "from-blue-500/20 to-blue-900/10",
      borderColor: "border-blue-500/50",
      iconColor: "text-blue-500",
      buttonColor: "bg-blue-600 hover:bg-blue-500",
    },
    {
      id: 2,
      name: "6 Months",
      price: "$24.99",
      period: "/6 months",
      badge: "Save 15%",
      features: [
        "Ad-Free Streaming",
        "HD & 4K Quality",
        "Watch on Any Device",
        "Cancel Anytime",
      ],
      color: "from-purple-500/20 to-purple-900/10",
      borderColor: "border-purple-500/50",
      iconColor: "text-purple-500",
      buttonColor: "bg-purple-600 hover:bg-purple-500",
    },
    {
      id: 3,
      name: "12 Months",
      price: "$39.99",
      period: "/year",
      badge: "Best Value - Save 33%",
      features: [
        "Ad-Free Streaming",
        "HD & 4K Quality",
        "Watch on Any Device",
        "Cancel Anytime",
      ],
      color: "from-red-500/20 to-red-900/10",
      borderColor: "border-red-500/80",
      iconColor: "text-red-500",
      buttonColor: "bg-red-600 hover:bg-red-500",
      popular: true,
    },
    {
      id: 4,
      name: "Unlimited",
      price: "$99.99",
      period: " Lifetime",
      badge: "One Time Payment",
      features: [
        "Ad-Free Streaming Forever",
        "HD & 4K Quality",
        "Watch on Any Device",
        "Priority Support",
      ],
      color: "from-amber-500/20 to-amber-900/10",
      borderColor: "border-amber-500/50",
      iconColor: "text-amber-500",
      buttonColor: "bg-amber-600 hover:bg-amber-500",
    },
  ];

  const handleSubscribe = () => {
    toast.error("Payment integration required to process subscription.");
  };

  return (
    <div className="min-h-screen py-20 px-4 flex flex-col items-center bg-gradient-to-b from-[#111] to-[#0a0a0a]">
      <div className="max-w-6xl w-full flex flex-col items-center">
        
        <Crown className="w-16 h-16 text-yellow-500 mb-6" />
        <h1 className="text-4xl sm:text-5xl font-black text-center mb-4 tracking-tight">
          Upgrade to <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-yellow-500">Premium</span>
        </h1>
        <p className="text-xl text-gray-400 text-center max-w-2xl mb-12">
          Enjoy an uninterrupted, ad-free experience. Watch thousands of movies and TV shows in stunning HD & 4K quality.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 w-full mb-16">
          {plans.map((plan) => (
            <div 
              key={plan.id}
              className={`relative flex flex-col p-6 rounded-2xl border ${plan.borderColor} bg-gradient-to-b ${plan.color} backdrop-blur-sm transition-transform duration-300 hover:-translate-y-2 cursor-pointer ${selectedPlan === plan.id ? 'ring-2 ring-white/50 scale-105 shadow-2xl' : ''}`}
              onClick={() => setSelectedPlan(plan.id)}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-red-600 text-white text-xs font-bold uppercase tracking-wider py-1 px-3 rounded-full flex items-center gap-1 shadow-lg shadow-red-600/30">
                  <Sparkles className="w-3 h-3" />
                  Most Popular
                </div>
              )}

              {plan.badge && !plan.popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gray-800 text-gray-200 text-xs font-bold uppercase tracking-wider py-1 px-3 rounded-full border border-gray-700">
                  {plan.badge}
                </div>
              )}

              <h3 className="text-xl font-bold mb-2 text-white text-center mt-2">{plan.name}</h3>
              
              <div className="flex items-end justify-center gap-1 mb-6">
                <span className="text-4xl font-black tracking-tighter text-white">{plan.price}</span>
                <span className="text-gray-400 text-sm mb-1">{plan.period}</span>
              </div>

              <div className="flex-1 flex flex-col gap-4 mb-8">
                {plan.features.map((feature, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className={`p-1 rounded-full bg-white/5 border border-white/10 ${plan.iconColor}`}>
                      <Check className="w-3 h-3" />
                    </div>
                    <span className="text-sm text-gray-300 font-medium">{feature}</span>
                  </div>
                ))}
              </div>

              <button 
                className={`w-full py-3 rounded-xl font-bold text-white transition-colors shadow-lg ${plan.buttonColor}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedPlan(plan.id);
                  handleSubscribe();
                }}
              >
                Choose Plan
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-4xl text-center">
          <div className="flex flex-col items-center">
            <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center mb-4 text-blue-500">
              <Zap className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-lg mb-2">No Ads, No Interruptions</h4>
            <p className="text-sm text-gray-400">Stream smoothly without any ad breaks. We are introducing Adsterra and Monetag ads for free users, but Premium removes them all.</p>
          </div>
          <div className="flex flex-col items-center">
            <div className="w-12 h-12 rounded-full bg-purple-500/10 flex items-center justify-center mb-4 text-purple-500">
              <Sparkles className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-lg mb-2">Maximum Quality</h4>
            <p className="text-sm text-gray-400">Enjoy your favorite content in beautiful 4K HDR quality. Hear every detail with spatial audio support.</p>
          </div>
          <div className="flex flex-col items-center">
            <div className="w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center mb-4 text-green-500">
              <Shield className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-lg mb-2">Secure & Private</h4>
            <p className="text-sm text-gray-400">Cancel your subscription online at any time. We use bank-level security for your payments.</p>
          </div>
        </div>

      </div>
    </div>
  );
}
