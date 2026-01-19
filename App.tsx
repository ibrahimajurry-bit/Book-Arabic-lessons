
import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, 
  Loader2, 
  MessageCircle, 
  Lock, 
  Trash2, 
  Users, 
  LayoutDashboard, 
  ShieldCheck, 
  ChevronLeft, 
  Star,
  Unlock,
  RefreshCcw,
  X,
  Phone,
  Calendar as CalendarIcon
} from 'lucide-react';
import { Language, BookingData } from './types';
import { translations } from './translations';

const WEB3FORMS_ACCESS_KEY = "3bf3fcfc-7c47-47ff-811f-5c8f6a104211";
const TEACHER_PHONE = "+971585410989";
const MEET_LINK = "meet.google.com/ecw-varw-ngh";
const TEACHER_PASS = "hima010";

const App: React.FC = () => {
  const [lang, setLang] = useState<Language>('ar');
  const t = translations[lang];
  const isRtl = lang === 'ar';

  const [formData, setFormData] = useState({
    name: '',
    country: '',
    phone: '',
    email: '',
    plan: 1 
  });

  const days = isRtl 
    ? ['الجمعة', 'السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس']
    : ['Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];

  const [activeDay, setActiveDay] = useState(days[0]);
  const [selectedSlots, setSelectedSlots] = useState<{ day: string; time: string }[]>([]);
  const [bookedSlots, setBookedSlots] = useState<{ day: string; time: string }[]>([]);
  const [manualOverrides, setManualOverrides] = useState<{ day: string; time: string; type: 'BLOCK' | 'OPEN' }[]>([]);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [lastBooking, setLastBooking] = useState<BookingData | null>(null);
  
  const [isTeacherMode, setIsTeacherMode] = useState(false);
  const [teacherPin, setTeacherPin] = useState('');
  const [showPinInput, setShowPinInput] = useState(false);

  useEffect(() => {
    const savedBooked = localStorage.getItem('dar_booked_v8');
    const savedOverrides = localStorage.getItem('dar_overrides_v8');
    if (savedBooked) setBookedSlots(JSON.parse(savedBooked));
    if (savedOverrides) setManualOverrides(JSON.parse(savedOverrides));
  }, []);

  const calculatePricing = () => {
    const weeklyHours = selectedSlots.length;
    const isUAE = formData.country.toLowerCase().includes('uae') || 
                  formData.country.includes('إمارات') || 
                  formData.country.includes('امارات');
    
    const hourlyRate = isUAE ? 100 : 10;
    const currency = isUAE ? 'AED' : 'USD';
    const monthlyTotal = weeklyHours * hourlyRate * 4;
    const totalWithMonths = monthlyTotal * formData.plan;
    
    let discount = 0;
    if (formData.plan === 3) discount = 10;
    else if (formData.plan === 6) discount = 15;
    
    const final = Math.round(totalWithMonths * (1 - discount / 100));
    return { weeklyHours, currency, discount, final };
  };

  const pricing = calculatePricing();

  const getSlotStatus = (day: string, hour: number) => {
    const timeKey = hour.toString();
    if (bookedSlots.some(s => s.day === day && s.time === timeKey)) return 'TAKEN';
    const override = manualOverrides.find(o => o.day === day && o.time === timeKey);
    if (override) return override.type === 'OPEN' ? 'AVAILABLE' : 'CLOSED';

    const isFri = ['الجمعة', 'Friday'].includes(day);
    if (isFri && hour >= 12 && hour < 14) return 'CLOSED';

    const type = isFri ? 'FRI' : (['السبت', 'Saturday'].includes(day)) ? 'SAT' : (['الأحد', 'Sunday'].includes(day)) ? 'SUN' : 'WEEKDAY';
    let isOpen = false;
    switch (type) {
      case 'WEEKDAY': isOpen = hour >= 17 && hour < 22; break;
      case 'FRI': isOpen = (hour >= 5 && hour < 12) || (hour >= 14 && hour < 19); break;
      case 'SAT': isOpen = hour >= 5 && hour < 19; break;
      case 'SUN': isOpen = hour >= 5 && hour < 22; break;
    }
    return isOpen ? 'AVAILABLE' : 'CLOSED';
  };

  const handleSlotClick = (day: string, time: string) => {
    if (isTeacherMode) {
      if (bookedSlots.some(s => s.day === day && s.time === time)) {
        if (window.confirm(isRtl ? 'إلغاء حجز هذا الطالب؟' : 'Cancel this booking?')) {
          const newBooked = bookedSlots.filter(s => !(s.day === day && s.time === time));
          setBookedSlots(newBooked);
          localStorage.setItem('dar_booked_v8', JSON.stringify(newBooked));
        }
        return;
      }
      const currentStatus = getSlotStatus(day, parseInt(time));
      let newOverrides = [...manualOverrides];
      const existingIdx = newOverrides.findIndex(o => o.day === day && o.time === time);
      if (existingIdx > -1) {
        if (newOverrides[existingIdx].type === 'OPEN') newOverrides[existingIdx].type = 'BLOCK';
        else newOverrides.splice(existingIdx, 1);
      } else {
        newOverrides.push({ day, time, type: currentStatus === 'AVAILABLE' ? 'BLOCK' : 'OPEN' });
      }
      setManualOverrides(newOverrides);
      localStorage.setItem('dar_overrides_v8', JSON.stringify(newOverrides));
      return;
    }

    const isSelected = selectedSlots.some(s => s.day === day && s.time === time);
    if (isSelected) setSelectedSlots(selectedSlots.filter(s => !(s.day === day && s.time === time)));
    else setSelectedSlots([...selectedSlots, { day, time }]);
  };

  const handleFinalBooking = async () => {
    if (selectedSlots.length === 0) return;
    setIsSending(true);
    const booking: BookingData = {
      id: Math.random().toString(36).substr(2, 9).toUpperCase(),
      name: formData.name, country: formData.country, phone: formData.phone, email: formData.email,
      hoursPerWeek: selectedSlots.length, planMonths: formData.plan, slots: selectedSlots,
      totalCost: pricing.final, currency: pricing.currency as any, timestamp: Date.now()
    };
    try {
      await fetch("https://api.web3forms.com/submit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_key: WEB3FORMS_ACCESS_KEY, subject: `حجز جديد: ${booking.name}`, message: `طالب جديد: ${booking.name}\nالهاتف: ${booking.phone}\nالإجمالي: ${booking.totalCost} ${booking.currency}` }),
      });
      const newBooked = [...bookedSlots, ...selectedSlots];
      setBookedSlots(newBooked);
      localStorage.setItem('dar_booked_v8', JSON.stringify(newBooked));
      setLastBooking(booking);
      setIsSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { alert("Network Error"); } finally { setIsSending(false); }
  };

  return (
    <div className={`min-h-screen ${isRtl ? 'rtl' : 'ltr'} bg-slate-50 pb-24 font-['Cairo']`} dir={isRtl ? 'rtl' : 'ltr'}>
      
      {/* Navbar Elegant */}
      <header className="bg-white border-b-4 border-yellow-500 sticky top-0 z-[100] h-20 shadow-lg flex items-center justify-between px-6 lg:px-12">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-950 rounded-xl flex items-center justify-center text-yellow-500 font-black text-2xl shadow-md border border-yellow-500/20">D</div>
          <div>
            <h1 className="text-xl font-black text-blue-950 leading-none">Dar Al-Khalil</h1>
            <p className="text-[10px] text-yellow-600 font-bold uppercase tracking-widest">{t.subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex bg-gray-100 p-1 rounded-lg border">
            {['ar', 'en'].map(l => (
              <button key={l} onClick={() => setLang(l as Language)} className={`px-4 py-1.5 rounded-md text-xs font-black transition-all ${lang === l ? 'bg-blue-950 text-white shadow-sm' : 'text-gray-400 hover:text-blue-950'}`}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          {isTeacherMode && <div className="bg-rose-600 text-white px-3 py-1.5 rounded-lg text-[10px] font-black shadow-sm animate-pulse">ADMIN</div>}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        
        {isTeacherMode && (
          <div className="mb-8 bg-blue-950 p-6 rounded-3xl shadow-xl text-white border-b-4 border-yellow-500 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4 text-center sm:text-start">
              <div className="p-3 bg-yellow-500 rounded-xl text-blue-950"><LayoutDashboard size={24} /></div>
              <div>
                <h2 className="font-black text-lg leading-tight">لوحة الإدارة</h2>
                <p className="text-yellow-500/60 text-xs font-bold">اضغط لتغيير الحالة فوراً</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => {if(confirm('تصفير كل الإعدادات؟')){localStorage.clear();location.reload();}}} className="flex items-center gap-2 px-4 py-2 bg-rose-600 rounded-xl text-xs font-black hover:bg-rose-700 transition-all"><RefreshCcw size={14}/> ريست</button>
              <button onClick={() => setIsTeacherMode(false)} className="px-6 py-2 bg-white text-blue-950 rounded-xl text-xs font-black hover:bg-gray-100">خروج</button>
            </div>
          </div>
        )}

        {!isSuccess ? (
          <div className="space-y-8">
            
            {/* Form Info */}
            {!isTeacherMode && (
              <section className="bg-white p-6 rounded-3xl shadow-md border border-gray-100 grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: t.fullName, val: formData.name, key: 'name', ph: 'Ibrahim Ajurry' },
                  { label: t.country, val: formData.country, key: 'country', ph: 'UAE / Jordan' },
                  { label: t.phone, val: formData.phone, key: 'phone', ph: '+971...' },
                  { label: t.email, val: formData.email, key: 'email', ph: 'hima@mail.com' }
                ].map(f => (
                  <div key={f.key} className="space-y-1">
                    <label className="text-[10px] font-black text-blue-950/30 uppercase px-2">{f.label}</label>
                    <input required type="text" placeholder={f.ph} value={f.val} onChange={(e) => setFormData({...formData, [f.key]: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-yellow-500 outline-none font-bold text-sm transition-all" />
                  </div>
                ))}
              </section>
            )}

            {/* Scheduler Balanced */}
            <section className="bg-white rounded-[2rem] shadow-xl border-t-8 border-yellow-500 overflow-hidden flex flex-col lg:flex-row min-h-[500px]">
              {/* Days Sidebar */}
              <div className="w-full lg:w-64 bg-slate-50 p-6 border-l border-gray-100 space-y-2">
                <h3 className="text-[10px] font-black text-blue-900/40 uppercase mb-4 tracking-widest px-2 italic">Select Day</h3>
                {days.map((day) => (
                  <button key={day} onClick={() => setActiveDay(day)} className={`w-full py-3.5 px-5 rounded-xl text-sm font-black transition-all flex items-center justify-between ${activeDay === day ? 'bg-blue-950 text-white shadow-md' : 'bg-white text-blue-950 border border-gray-200 hover:border-yellow-400 hover:bg-yellow-50/50'}`}>
                    <span>{day}</span>
                    <ChevronLeft size={16} className={`${activeDay === day ? 'text-yellow-500' : 'opacity-0'}`} />
                  </button>
                ))}
              </div>

              {/* Hours Grid */}
              <div className="flex-1 p-6 lg:p-8 bg-white relative">
                 <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
                   {Array.from({ length: 18 }, (_, i) => i + 5).map(h => {
                     const status = getSlotStatus(activeDay, h);
                     const isSelected = selectedSlots.some(s => s.day === activeDay && s.time === h.toString());
                     const timeStr = h < 10 ? `0${h}:00` : `${h}:00`;

                     if (isTeacherMode) {
                        const isBooked = status === 'TAKEN';
                        const isAvailable = status === 'AVAILABLE';
                        return (
                          <button key={h} onClick={() => handleSlotClick(activeDay, h.toString())} className={`h-24 rounded-2xl border-2 text-lg font-black transition-all flex flex-col items-center justify-center gap-1 shadow-sm ${isBooked ? 'bg-rose-500 border-rose-600 text-white animate-pulse' : isAvailable ? 'bg-yellow-100 border-yellow-500 text-yellow-700' : 'bg-slate-800 border-slate-900 text-white'}`}>
                            <span className="text-xs">{timeStr}</span>
                            {isBooked ? <Users size={16}/> : isAvailable ? <Unlock size={16}/> : <Lock size={16}/>}
                          </button>
                        );
                     }

                     if (status === 'AVAILABLE') {
                       return (
                         <button key={h} onClick={() => handleSlotClick(activeDay, h.toString())} className={`h-20 rounded-2xl border-2 text-lg font-black transition-all shadow-sm flex items-center justify-center ${isSelected ? 'bg-blue-950 border-blue-950 text-white' : 'bg-white border-yellow-200 text-yellow-600 hover:border-yellow-500 hover:bg-yellow-50'}`}>
                           {timeStr}
                         </button>
                       );
                     }

                     return (
                       <div key={h} className="h-20 rounded-2xl border border-gray-100 bg-gray-50/50 text-gray-200 text-lg font-bold flex items-center justify-center cursor-not-allowed opacity-50">
                         {timeStr}
                       </div>
                     );
                   })}
                 </div>

                 {!isTeacherMode && selectedSlots.length > 0 && (
                   <div className="mt-8 p-6 bg-yellow-50 rounded-2xl border-2 border-dashed border-yellow-200">
                     <div className="flex flex-wrap gap-2">
                       {selectedSlots.map((s, i) => (
                         <div key={i} className="bg-white px-4 py-2 rounded-lg text-xs font-black text-blue-950 border border-yellow-100 shadow-sm flex items-center gap-3">
                           <span className="opacity-40">{s.day}</span>
                           <span>{s.time}:00</span>
                           <button onClick={() => handleSlotClick(s.day, s.time)} className="text-rose-400 hover:text-rose-600"><X size={14}/></button>
                         </div>
                       ))}
                     </div>
                   </div>
                 )}
              </div>
            </section>

            {/* Pricing Section Balanced */}
            {!isTeacherMode && (
              <section className="bg-white p-8 rounded-3xl shadow-lg border border-gray-100 flex flex-col lg:flex-row items-center justify-between gap-8">
                <div className="flex gap-4">
                  {[1, 3, 6].map((m) => (
                    <button key={m} onClick={() => setFormData({...formData, plan: m})} className={`px-6 py-4 rounded-2xl border-2 transition-all text-center relative ${formData.plan === m ? 'border-blue-950 bg-blue-50 shadow-md' : 'border-gray-100 bg-white hover:border-yellow-200'}`}>
                      {m > 1 && <div className="absolute -top-2 left-1/2 -translate-x-1/2 bg-yellow-500 text-blue-950 text-[8px] px-2 py-0.5 rounded-full font-black shadow-sm">Save {m === 3 ? '10%' : '15%'}</div>}
                      <p className="text-sm font-black text-blue-950">{m === 1 ? '1 Month' : m + ' Months'}</p>
                    </button>
                  ))}
                </div>
                <div className="text-center lg:text-end">
                   <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Payment</p>
                   <p className="text-4xl font-black text-blue-950 tabular-nums">
                     {pricing.final} <span className="text-lg text-yellow-600 ml-1">{pricing.currency}</span>
                   </p>
                </div>
              </section>
            )}

            {/* Bottom Floating Bar Elegant */}
            {!isTeacherMode && (
              <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 backdrop-blur-xl border-t border-gray-100 z-[110] flex justify-center">
                <button onClick={handleFinalBooking} disabled={selectedSlots.length === 0 || isSending} className={`px-12 py-4 rounded-2xl font-black text-white shadow-xl transition-all flex items-center gap-3 text-lg ${selectedSlots.length > 0 ? 'bg-blue-950 hover:bg-blue-900 active:scale-95' : 'bg-gray-200 grayscale cursor-not-allowed'}`}>
                  {isSending ? <Loader2 className="animate-spin" size={20} /> : <><ShieldCheck size={20} className="text-yellow-500" /> {t.bookNow.toUpperCase()}</>}
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Success Screen Balanced */
          <div className="max-w-2xl mx-auto text-center space-y-12 py-12 animate-in fade-in duration-1000">
            <div className="w-24 h-24 bg-emerald-50 text-emerald-500 rounded-3xl flex items-center justify-center mx-auto shadow-lg border-4 border-white"><CheckCircle2 size={48} /></div>
            <h2 className="text-4xl font-black text-blue-950">Success!</h2>
            <div className="bg-blue-950 text-yellow-500 p-6 rounded-2xl font-black text-lg shadow-inner break-all">{MEET_LINK}</div>
            <div className="bg-white p-12 rounded-[2.5rem] shadow-xl border border-gray-100 space-y-8">
               <div className="space-y-2">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.4em]">Contact Prof. Ibrahim</p>
                  <p className="text-4xl font-black text-blue-950">{TEACHER_PHONE}</p>
               </div>
               <a href={`https://wa.me/${TEACHER_PHONE.replace('+', '')}`} target="_blank" className="flex items-center justify-center gap-3 bg-emerald-500 text-white px-8 py-4 rounded-2xl font-black shadow-lg hover:bg-emerald-600 transition-all text-lg">
                 <MessageCircle size={24} /> WHATSAPP NOW
               </a>
               <button onClick={() => { setIsSuccess(false); setSelectedSlots([]); }} className="text-xs font-bold text-gray-300 hover:text-blue-950 transition-colors">Go Back Home</button>
            </div>
          </div>
        )}
      </main>

      <footer className="py-20 text-center space-y-8">
        <p className="text-[10px] font-black text-gray-400 tracking-widest uppercase opacity-40">© 2024 DAR AL-KHALIL • PREMIUM EDUCATION</p>
        <div className="flex justify-center">
          {showPinInput ? (
            <div className="flex gap-2 bg-white p-1.5 rounded-xl shadow-xl border border-blue-950/20">
              <input type="password" placeholder="PIN" className="w-24 px-3 py-1 text-sm outline-none font-black text-center" value={teacherPin} onChange={e => setTeacherPin(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleTeacherLogin()} autoFocus />
              <button onClick={handleTeacherLogin} className="bg-blue-950 text-white px-4 py-1.5 rounded-lg text-[10px] font-black">LOGIN</button>
              <button onClick={() => setShowPinInput(false)} className="px-2 text-gray-400"><X size={14}/></button>
            </div>
          ) : (
            <button onClick={() => setShowPinInput(true)} className="text-[10px] font-black text-blue-950/20 uppercase tracking-widest flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg hover:bg-white hover:text-blue-950 transition-all">
              <Lock size={12} /> ADMIN ENTRY
            </button>
          )}
        </div>
      </footer>
    </div>
  );

  function handleTeacherLogin() {
    if (teacherPin === TEACHER_PASS) {
      setIsTeacherMode(true);
      setShowPinInput(false);
      setTeacherPin('');
    } else {
      alert('INVALID PIN');
    }
  }
};

export default App;
