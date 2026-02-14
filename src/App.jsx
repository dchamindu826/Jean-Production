import React, { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';
import html2canvas from 'html2canvas';
import { Trash2, Factory, Filter, Share2, PlusCircle, Pencil, Save, X, DollarSign } from 'lucide-react';

// 1. Data Definitions
const PROCESS_TYPES = {
  Chemical: [
    { code: 'DE', label: 'Desize' },
    { code: 'SE', label: 'Enzyme Stone' },
    { code: 'DSE', label: 'Enzyme Stone (Double)' },
    { code: 'B', label: 'Bleach' },
    { code: 'DB', label: 'Double Bleach' },
    { code: 'N', label: 'Neutralize' },
    { code: 'T', label: 'Tint' },
    { code: 'S', label: 'Soft' },
  ],
  Dry: [
    { code: 'HS', label: 'Handshine' },
    { code: 'PP', label: 'PP' },
    { code: 'PPO', label: 'PP Overall' },
    { code: 'W', label: 'Whisker' },
    { code: 'G', label: 'Grinding' },
    { code: 'TL', label: 'Tool' },
    { code: 'RIP', label: 'RIP' },
  ],
  // Combine both for Sub Contract or define specific ones
  SubContract: [
    { code: 'HS', label: 'Handshine' },
    { code: 'PP', label: 'PP' },
    { code: 'PPO', label: 'PP Overall' },
    { code: 'W', label: 'Whisker' },
    { code: 'G', label: 'Grinding' },
    { code: 'TL', label: 'Tool' },
    { code: 'RIP', label: 'RIP' },
  ]
};

const STAGE_OPTIONS = ['Before', 'After', 'Finished'];

export default function App() {
  // --- STATE ---
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  
  // Form State
  const [formDate, setFormDate] = useState(new Date().toISOString().slice(0, 10));
  const [styleNo, setStyleNo] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState(''); // NEW: Unit Price
  const [category, setCategory] = useState('Chemical');
  const [selectedProcessTypes, setSelectedProcessTypes] = useState([]); 
  const [stage, setStage] = useState('Finished');
  
  // Editing State
  const [editingId, setEditingId] = useState(null);

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  // REFS FOR IMAGE CAPTURE
  const washingRef = useRef(null);
  const dryRef = useRef(null);
  const subContractRef = useRef(null); // NEW Ref

  useEffect(() => {
    fetchLogs();
  }, [startDate, endDate]);

  // --- AUTO LOAD PRICE LOGIC ---
  useEffect(() => {
    // When category is SubContract and a process is selected, try to find saved price
    if (category === 'SubContract' && selectedProcessTypes.length > 0) {
        const lastUsedPrice = localStorage.getItem(`price_${selectedProcessTypes[0]}`);
        if (lastUsedPrice) {
            setUnitPrice(lastUsedPrice);
        }
    }
  }, [selectedProcessTypes, category]);

  // --- FUNCTIONS ---
  const toggleProcessType = (typeLabel) => {
    if (selectedProcessTypes.includes(typeLabel)) {
      setSelectedProcessTypes(selectedProcessTypes.filter(t => t !== typeLabel));
    } else {
      setSelectedProcessTypes([...selectedProcessTypes, typeLabel]);
    }
  };

  const fetchLogs = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('production_logs')
      .select('*')
      .gte('date', startDate)
      .lte('date', endDate)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });
    if (data) setLogs(data);
    setLoading(false);
  };

  const handleEdit = (log) => {
    setEditingId(log.id);
    setFormDate(log.date);
    setStyleNo(log.style_number);
    setQuantity(log.quantity);
    setCategory(log.category);
    setStage(log.stage);
    setUnitPrice(log.unit_price || ''); // Load price if exists
    
    if (log.process_type) {
        setSelectedProcessTypes(log.process_type.split(', '));
    } else {
        setSelectedProcessTypes([]);
    }
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setStyleNo('');
    setQuantity('');
    setUnitPrice('');
    setSelectedProcessTypes([]);
    setFormDate(new Date().toISOString().slice(0, 10));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!styleNo || !quantity || selectedProcessTypes.length === 0) return alert("Please fill details!");
    
    // Validation for SubContract
    if (category === 'SubContract' && !unitPrice) return alert("Please enter Unit Price for Sub Contract!");

    const processTypeString = selectedProcessTypes.join(', ');
    
    // Save Price to LocalStorage for future use
    if (category === 'SubContract' && unitPrice) {
        localStorage.setItem(`price_${selectedProcessTypes[0]}`, unitPrice);
    }

    const logData = { 
        date: formDate, 
        style_number: styleNo, 
        quantity: parseInt(quantity), 
        category, 
        process_type: processTypeString, 
        stage,
        unit_price: category === 'SubContract' ? parseFloat(unitPrice) : 0 // Save Price
    };

    if (editingId) {
        const { error } = await supabase.from('production_logs').update(logData).eq('id', editingId);
        if (!error) { alert("Record Updated!"); setEditingId(null); } 
        else { alert("Error: " + error.message); }
    } else {
        const { error } = await supabase.from('production_logs').insert([logData]);
        if (!error) { alert("Added!"); } 
        else { alert("Error: " + error.message); }
    }

    if (!editingId) { 
        setStyleNo(''); setQuantity(''); setSelectedProcessTypes([]); 
        // We keep unitPrice populated as it might be same for next entry, or clear it if you prefer:
        // setUnitPrice(''); 
    }
    fetchLogs();
  };

  const handleDelete = async (id) => {
    if(confirm('Delete record?')){
        const { error } = await supabase.from('production_logs').delete().eq('id', id);
        if (!error) fetchLogs();
    }
  };

  const shareImage = async (deptType) => {
    let element;
    if (deptType === 'Chemical') element = washingRef.current;
    else if (deptType === 'Dry') element = dryRef.current;
    else element = subContractRef.current;

    if(!element) return;

    try {
      const canvas = await html2canvas(element, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false });
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], `Production_${deptType}.png`, { type: 'image/png' });
        if (navigator.share && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: `${deptType} Update`, text: `Production Update.` });
        } else {
          const link = document.createElement('a');
          link.href = canvas.toDataURL('image/png');
          link.download = `Production_${deptType}.png`;
          link.click();
        }
      }, 'image/png');
    } catch (error) { console.error("Error", error); alert("Error generating image."); }
  };

  const chemicalLogs = logs.filter(l => l.category === 'Chemical');
  const dryLogs = logs.filter(l => l.category === 'Dry');
  const subLogs = logs.filter(l => l.category === 'SubContract');

  // Calculate Sub Contract Total Amount
  const subTotalQty = subLogs.reduce((s, i) => s + i.quantity, 0);
  const subTotalAmount = subLogs.reduce((s, i) => s + (i.quantity * (i.unit_price || 0)), 0);

  // --- RENDER POST (Enhanced for SubContract) ---
  const renderPost = (deptName, logsList, totalQty, totalAmount, colorTheme, ref) => {
    const isBlue = colorTheme === 'blue';
    const isPurple = colorTheme === 'purple'; // For Sub Contract
    
    let headerBg, badgeText, cardBg, cardBorder, qtyColor;

    if (isBlue) {
        headerBg = '#1e3a8a'; badgeText = '#1e40af'; cardBg = '#eff6ff'; cardBorder = '#3b82f6'; qtyColor = '#2563eb';
    } else if (isPurple) {
        headerBg = '#581c87'; badgeText = '#6b21a8'; cardBg = '#f3e8ff'; cardBorder = '#a855f7'; qtyColor = '#7e22ce';
    } else { // Orange
        headerBg = '#c2410c'; badgeText = '#c2410c'; cardBg = '#fff7ed'; cardBorder = '#f97316'; qtyColor = '#ea580c';
    }

    return (
      <div ref={ref} style={{ width: '450px', backgroundColor: 'white', fontFamily: 'Arial, sans-serif' }} className="shadow-2xl flex-shrink-0">
        
        {/* Header */}
        <div style={{ backgroundColor: headerBg, padding: '30px', textAlign: 'center', color: 'white' }}>
          <h2 style={{ fontSize: '26px', fontWeight: '900', textTransform: 'uppercase', margin: 0, letterSpacing: '1px' }}>{deptName}</h2>
          <h3 style={{ fontSize: '12px', fontWeight: '600', opacity: 0.9, textTransform: 'uppercase', letterSpacing: '2px', marginTop: '5px' }}>Production Update</h3>
          
          <div style={{ marginTop: '15px', color: 'rgba(255,255,255,0.8)', fontSize: '14px' }}>
            {startDate === endDate ? startDate : `${startDate} to ${endDate}`}
          </div>

          {/* Badge Area */}
          <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
             <div style={{ backgroundColor: 'white', padding: '6px 20px', borderRadius: '50px', display: 'flex', alignItems: 'center', gap: '10px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
                <span style={{ fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase', color: '#6b7280' }}>Total Qty</span>
                <span style={{ fontSize: '18px', fontWeight: '900', color: badgeText }}>{totalQty} pcs</span>
             </div>
             
             {/* Show Money Total for Sub Contract */}
             {isPurple && (
                 <div style={{ backgroundColor: '#fcd34d', padding: '6px 20px', borderRadius: '50px', display: 'flex', alignItems: 'center', gap: '10px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
                    <span style={{ fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase', color: '#78350f' }}>Total Amount</span>
                    <span style={{ fontSize: '18px', fontWeight: '900', color: '#78350f' }}>Rs. {totalAmount.toLocaleString()}</span>
                 </div>
             )}
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '25px', backgroundColor: 'white' }}>
          {logsList.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              {logsList.map(log => (
                <div key={log.id} style={{ 
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                    padding: '15px', borderRadius: '12px', 
                    backgroundColor: cardBg, borderLeft: `5px solid ${cardBorder}`, boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
                }}>
                  <div style={{ width: '60%' }}>
                    <span style={{ display: 'block', fontWeight: '900', color: '#1f2937', fontSize: '18px', lineHeight: '1.2' }}>{log.style_number}</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 'bold', color: '#4b5563', textTransform: 'uppercase' }}>{log.process_type}</span>
                        <span style={{ fontSize: '9px', backgroundColor: 'white', border: '1px solid #d1d5db', padding: '2px 5px', borderRadius: '4px', color: '#6b7280', fontWeight: 'bold', textTransform: 'uppercase' }}>{log.stage}</span>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                     <span style={{ display: 'block', fontWeight: '900', fontSize: '24px', lineHeight: '1', color: qtyColor }}>{log.quantity}</span>
                     <span style={{ fontSize: '9px', color: '#9ca3af', fontWeight: 'bold', textTransform: 'uppercase' }}>PCS</span>
                     
                     {/* Show Price for Sub Contract */}
                     {isPurple && (
                         <div style={{ marginTop: '5px', borderTop: `1px dashed ${cardBorder}`, paddingTop: '4px' }}>
                            <div style={{ fontSize: '10px', color: '#6b7280' }}>@ {log.unit_price}</div>
                            <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#581c87' }}>{(log.quantity * log.unit_price).toLocaleString()}</div>
                         </div>
                     )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px', border: '2px dashed #e5e7eb', borderRadius: '10px', color: '#9ca3af', fontStyle: 'italic' }}>No records found</div>
          )}
        </div>

        {/* Footer */}
        <div style={{ backgroundColor: '#f9fafb', padding: '15px', textAlign: 'center', borderTop: '1px solid #e5e7eb' }}>
          <p style={{ fontSize: '10px', color: '#9ca3af', fontWeight: 'bold', letterSpacing: '2px', textTransform: 'uppercase', margin: 0 }}>Generated by Jeans Production System</p>
        </div>
      </div>
    );
  };

  const grandTotal = logs.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto">
        
        {/* HEADER */}
        <div className="bg-white p-6 rounded-2xl shadow-sm mb-6 border-l-4 border-blue-600">
          <div className="flex justify-between items-center mb-4">
            <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2"><Factory className="text-blue-600" /> Jeans Production</h1>
            <div className="flex gap-3">
                 <div className="bg-blue-50 px-4 py-2 rounded-xl text-center">
                    <span className="block text-xs font-bold text-blue-500">TOTAL QTY</span>
                    <span className="text-2xl font-bold text-blue-700">{grandTotal}</span>
                 </div>
                 <div className="bg-purple-50 px-4 py-2 rounded-xl text-center hidden md:block">
                    <span className="block text-xs font-bold text-purple-500">SUB VALUE</span>
                    <span className="text-2xl font-bold text-purple-700">Rs. {subTotalAmount.toLocaleString()}</span>
                 </div>
            </div>
          </div>
          <div className="bg-gray-100 p-3 rounded-lg flex flex-col md:flex-row gap-3 items-center">
            <Filter size={18} className="text-gray-500" />
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="p-2 rounded border text-sm font-bold" />
            <span className="text-gray-400">to</span>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="p-2 rounded border text-sm font-bold" />
          </div>
        </div>

        {/* INPUT FORM */}
        <div className={`p-6 rounded-2xl shadow-sm mb-8 border transition-colors ${editingId ? 'bg-yellow-50 border-yellow-400' : 'bg-white border-gray-100'}`}>
           <div className="flex justify-between items-center mb-4">
                <h2 className={`text-lg font-bold flex items-center gap-2 ${editingId ? 'text-yellow-700' : 'text-gray-700'}`}>
                    {editingId ? <><Pencil size={20}/> Edit Entry</> : <><PlusCircle size={20} className="text-green-600"/> Add Daily Entry</>}
                </h2>
                {editingId && (
                    <button onClick={cancelEdit} className="text-xs font-bold text-red-500 flex items-center gap-1 bg-white px-3 py-1 rounded shadow-sm hover:bg-red-50"><X size={14}/> Cancel</button>
                )}
           </div>
           
           <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div><label className="text-xs font-bold text-gray-500 uppercase">Date</label><input type="date" value={formDate} onChange={e => setFormDate(e.target.value)} className="w-full p-2 border rounded-lg bg-white" /></div>
              <div><label className="text-xs font-bold text-gray-500 uppercase">Style No</label><input type="text" value={styleNo} onChange={e => setStyleNo(e.target.value)} className="w-full p-2 border rounded-lg bg-white" /></div>
              
              {/* CATEGORY SELECTOR */}
              <div className="md:col-span-1">
                <label className="text-xs font-bold text-gray-500 uppercase">Category</label>
                <div className="flex gap-1 mt-1">
                   <button type="button" onClick={() => {setCategory('Chemical'); setSelectedProcessTypes([])}} className={`flex-1 py-2 px-1 rounded-lg text-[10px] md:text-xs font-bold border ${category === 'Chemical' ? 'bg-blue-600 text-white' : 'bg-white'}`}>Chemical</button>
                   <button type="button" onClick={() => {setCategory('Dry'); setSelectedProcessTypes([])}} className={`flex-1 py-2 px-1 rounded-lg text-[10px] md:text-xs font-bold border ${category === 'Dry' ? 'bg-orange-500 text-white' : 'bg-white'}`}>Dry</button>
                   <button type="button" onClick={() => {setCategory('SubContract'); setSelectedProcessTypes([])}} className={`flex-1 py-2 px-1 rounded-lg text-[10px] md:text-xs font-bold border ${category === 'SubContract' ? 'bg-purple-600 text-white' : 'bg-white'}`}>Sub Contract</button>
                </div>
              </div>

              {/* PROCESS SELECTOR */}
              <div className="md:col-span-3">
                <label className="text-xs font-bold text-gray-500 uppercase block mb-2">Select Process</label>
                <div className="flex flex-wrap gap-2 p-2 bg-gray-50 rounded border bg-white">
                  {PROCESS_TYPES[category].map((type) => (
                    <button key={type.code} type="button" onClick={() => toggleProcessType(type.label)} className={`px-3 py-1 rounded text-xs font-bold border ${selectedProcessTypes.includes(type.label) ? (category === 'SubContract' ? 'bg-purple-600 text-white' : (category === 'Dry' ? 'bg-orange-500 text-white' : 'bg-blue-600 text-white')) : 'bg-white'}`}>{type.label}</button>
                  ))}
                </div>
              </div>

              <div><label className="text-xs font-bold text-gray-500 uppercase">Stage</label><select value={stage} onChange={e => setStage(e.target.value)} className="w-full p-2 border rounded-lg bg-white">{STAGE_OPTIONS.map((opt) => (<option key={opt} value={opt}>{opt}</option>))}</select></div>
              <div><label className="text-xs font-bold text-gray-500 uppercase">Quantity</label><input type="number" value={quantity} onChange={e => setQuantity(e.target.value)} className="w-full p-2 border rounded-lg bg-white" /></div>
              
              {/* UNIT PRICE (Only for Sub Contract) */}
              {category === 'SubContract' && (
                  <div>
                      <label className="text-xs font-bold text-purple-600 uppercase flex items-center gap-1"><DollarSign size={12}/> Unit Price (Rs)</label>
                      <input type="number" step="0.01" value={unitPrice} onChange={e => setUnitPrice(e.target.value)} className="w-full p-2 border-2 border-purple-200 rounded-lg bg-purple-50" placeholder="0.00" />
                  </div>
              )}
            </div>
            
            <button type="submit" className={`mt-4 w-full text-white p-3 rounded-xl font-bold flex justify-center items-center gap-2 ${editingId ? 'bg-yellow-600 hover:bg-yellow-700' : (category === 'SubContract' ? 'bg-purple-800 hover:bg-purple-900' : 'bg-black hover:bg-gray-800')}`}>
                {editingId ? <><Save size={18}/> Update Record</> : "Save Record"}
            </button>
          </form>
        </div>

        {/* --- SHARE BUTTONS --- */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <button onClick={() => shareImage('Chemical')} className="bg-blue-600 text-white p-4 rounded-xl font-bold shadow-lg flex items-center justify-center gap-2 hover:bg-blue-700 transition"><Share2 size={20} /> Washing Post</button>
          <button onClick={() => shareImage('Dry')} className="bg-orange-600 text-white p-4 rounded-xl font-bold shadow-lg flex items-center justify-center gap-2 hover:bg-orange-700 transition"><Share2 size={20} /> Dry Post</button>
          <button onClick={() => shareImage('SubContract')} className="bg-purple-600 text-white p-4 rounded-xl font-bold shadow-lg flex items-center justify-center gap-2 hover:bg-purple-700 transition"><Share2 size={20} /> Sub Contract Post</button>
        </div>

        {/* --- POST CONTAINERS --- */}
        <div className="flex gap-8 mb-10 overflow-x-auto pb-4">
           {renderPost("WASHING DEPT", chemicalLogs, chemicalLogs.reduce((s,i)=>s+i.quantity,0), 0, 'blue', washingRef)}
           {renderPost("DRY PROCESS DEPT", dryLogs, dryLogs.reduce((s,i)=>s+i.quantity,0), 0, 'orange', dryRef)}
           {renderPost("SUB CONTRACTOR", subLogs, subTotalQty, subTotalAmount, 'purple', subContractRef)}
        </div>

        {/* LOGS LIST */}
        <div className="opacity-100 transition-opacity">
            <h3 className="text-center text-xs font-bold text-gray-400 uppercase mb-4">Recent Entries</h3>
            {logs.map(log => (
                <div key={log.id} className={`flex justify-between items-center bg-white p-3 mb-2 rounded border shadow-sm ${editingId === log.id ? 'border-yellow-500 bg-yellow-50' : ''}`}>
                    <div>
                      <span className="text-sm font-bold block">{log.style_number}</span>
                      <span className="text-xs text-gray-500">
                          {log.category} - {log.process_type}
                          {log.category === 'SubContract' && <span className="ml-2 text-purple-600 font-bold">(Rs. {log.unit_price})</span>}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold mr-2">{log.quantity}</span>
                      <button onClick={() => handleEdit(log)} className="text-blue-500 bg-blue-50 p-2 rounded hover:bg-blue-100"><Pencil size={16}/></button>
                      <button onClick={() => handleDelete(log.id)} className="text-red-500 bg-red-50 p-2 rounded hover:bg-red-100"><Trash2 size={16}/></button>
                    </div>
                </div>
            ))}
        </div>

      </div>
    </div>
  );
}