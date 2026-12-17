import React, { useState, useEffect } from 'react';
import apiClient from '../../api/axiosClient';
import { Card, Button, Spinner, EmptyState, Badge, Modal, Input } from '../../components/ui';
import { Ruler, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function MeasurementsPage() {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [categories, setCategories] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [selectedCat, setSelectedCat] = useState('');

  const fetchProfiles = async () => {
    try {
      const { data } = await apiClient.get('/customer-measurements');
      const list = data.data?.profiles || (Array.isArray(data.data) ? data.data : []);
      setProfiles(list);
    } catch {
      toast.error('Failed to load measurements');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfiles();
    apiClient
      .get('/categories')
      .then(r => {
        const cats = r.data?.data?.categories || (Array.isArray(r.data?.data) ? r.data.data : []);
        setCategories(cats);
      })
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (selectedCat) {
      apiClient
        .get(`/measurement-templates?categoryId=${selectedCat}`)
        .then(r => {
          const tmpl = r.data?.data?.template ? [r.data.data.template] : (Array.isArray(r.data?.data) ? r.data.data : []);
          setTemplates(tmpl);
        })
        .catch(() => setTemplates([]));
    } else {
      setTemplates([]);
    }
  }, [selectedCat]);

  const handleDeactivate = async (id) => {
    if (!confirm('Deactivate this measurement profile?')) return;
    try {
      await apiClient.patch(`/customer-measurements/${id}/deactivate`);
      toast.success('Profile deactivated');
      fetchProfiles();
    } catch {
      toast.error('Failed to deactivate profile');
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Measurement Profiles</h1>
          <p className="text-slate-400 text-sm mt-1">Save your custom body measurements for instant bespoke stitching</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="w-4 h-4" /> New Profile
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : profiles.length === 0 ? (
        <EmptyState
          icon={Ruler}
          title="No measurement profiles"
          description="Create your first measurement profile (Blouse, Suit, Lehenga) to begin placing bespoke orders."
          action={<Button onClick={() => setShowCreate(true)}><Plus className="w-4 h-4" /> Create Profile</Button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {profiles.map(p => (
            <Card key={p.id} className="p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="font-semibold text-slate-100">{p.profileName || p.label}</div>
                  <div className="text-xs text-amber-400 mt-0.5">
                    {p.template?.category?.name || p.template?.name || 'Custom Garment'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {p.isActive && <Badge color="emerald" size="xs">Active</Badge>}
                  <button
                    onClick={() => handleDeactivate(p.id)}
                    title="Deactivate profile"
                    className="text-slate-500 hover:text-red-400 transition-colors p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-3 border-t border-slate-700/40">
                {(p.values || []).slice(0, 8).map(v => (
                  <div key={v.id || v.fieldId} className="flex justify-between text-xs">
                    <span className="text-slate-400 truncate pr-1">{v.field?.label || v.fieldKey || 'Field'}</span>
                    <span className="text-amber-300 font-medium">
                      {Number(v.value)} {p.unit === 'CENTIMETERS' ? 'cm' : '"'}
                    </span>
                  </div>
                ))}
              </div>

              {(p.values?.length || 0) > 8 && (
                <div className="text-xs text-slate-500 mt-2">+{p.values.length - 8} more fields</div>
              )}

              <div className="mt-3 text-xs text-slate-500 flex items-center justify-between">
                <span>Unit: {p.unit || 'INCHES'}</span>
                <span>{new Date(p.updatedAt || p.createdAt).toLocaleDateString()}</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={showCreate}
        onClose={() => { setShowCreate(false); setSelectedCat(''); }}
        title="Create Measurement Profile"
        maxWidth="max-w-xl"
      >
        <CreateProfileForm
          categories={categories}
          templates={templates}
          selectedCat={selectedCat}
          setSelectedCat={setSelectedCat}
          onSuccess={() => { setShowCreate(false); setSelectedCat(''); fetchProfiles(); }}
        />
      </Modal>
    </div>
  );
}

function CreateProfileForm({ categories, templates, selectedCat, setSelectedCat, onSuccess }) {
  const [submitting, setSubmitting] = useState(false);
  const [fields, setFields] = useState({});
  const [label, setLabel] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState(null);

  // Auto-select template if single template returned for category
  useEffect(() => {
    if (templates.length === 1) {
      handleTemplateSelect(templates[0]);
    } else if (templates.length === 0) {
      setSelectedTemplate(null);
      setFields({});
    }
  }, [templates]);

  const handleTemplateSelect = (tmpl) => {
    setSelectedTemplate(tmpl);
    if (tmpl?.fields) {
      const initial = {};
      tmpl.fields.forEach(f => {
        initial[f.id] = f.minVal ? String(f.minVal) : '';
      });
      setFields(initial);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!label.trim()) return toast.error('Profile name is required');
    if (!selectedTemplate) return toast.error('Please select a measurement template');

    // Build values array
    const values = [];
    for (const field of (selectedTemplate.fields || [])) {
      const val = fields[field.id];
      if (field.isRequired && (val === undefined || val === '' || isNaN(Number(val)))) {
        return toast.error(`Please enter a valid value for "${field.label}"`);
      }
      if (val !== undefined && val !== '' && !isNaN(Number(val))) {
        values.push({
          fieldId: field.id,
          value: Number(val),
        });
      }
    }

    if (values.length === 0) {
      return toast.error('Please enter at least one measurement value');
    }

    setSubmitting(true);
    try {
      await apiClient.post('/customer-measurements', {
        templateId: selectedTemplate.id,
        profileName: label.trim(),
        unit: selectedTemplate.unit || 'INCHES',
        values,
      });
      toast.success('Measurement profile created successfully!');
      onSuccess();
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.errors?.[0]?.message || 'Failed to create profile';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Profile Name *"
        placeholder="e.g. My Festive Blouse, Everyday Kurti"
        value={label}
        onChange={e => setLabel(e.target.value)}
      />

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Garment Category *</label>
        <select
          value={selectedCat}
          onChange={e => { setSelectedCat(e.target.value); setSelectedTemplate(null); setFields({}); }}
          className="w-full px-4 py-3 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
        >
          <option value="">Select category...</option>
          {Array.isArray(categories) && categories.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {templates.length > 1 && (
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Select Template *</label>
          <div className="grid grid-cols-2 gap-2">
            {templates.map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTemplateSelect(t)}
                className={`text-left p-3 rounded-xl border text-sm transition-all ${
                  selectedTemplate?.id === t.id
                    ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                    : 'border-slate-700/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {selectedTemplate && selectedTemplate.fields && (
        <div className="space-y-2 pt-2 border-t border-slate-700/50">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400 uppercase tracking-wider">
            <span>Measurements ({selectedTemplate.unit ? selectedTemplate.unit.toLowerCase() : 'inches'})</span>
            <span className="text-amber-400/80 font-normal capitalize">{selectedTemplate.name}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 max-h-64 overflow-y-auto pr-1">
            {selectedTemplate.fields.map(f => (
              <Input
                key={f.id}
                label={`${f.label} ${f.isRequired ? '*' : ''}`}
                type="number"
                step="0.5"
                min={f.minVal ? Number(f.minVal) : 0}
                max={f.maxVal ? Number(f.maxVal) : 300}
                placeholder={`${f.minVal || 10} - ${f.maxVal || 60}`}
                value={fields[f.id] ?? ''}
                onChange={e => setFields(p => ({ ...p, [f.id]: e.target.value }))}
              />
            ))}
          </div>
        </div>
      )}

      <Button type="submit" className="w-full mt-2" loading={submitting}>
        Save Measurement Profile
      </Button>
    </form>
  );
}
