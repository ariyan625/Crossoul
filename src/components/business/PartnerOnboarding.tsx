import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { Briefcase, Shield, CheckCircle2, Upload, AlertCircle, FileText, ArrowRight } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

interface PartnerOnboardingProps {
  onNavigateToDashboard?: () => void
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '0.75rem 0.875rem',
  borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
  background: 'var(--bg-3)', color: 'var(--text-1)',
  fontSize: '0.9rem', outline: 'none', fontFamily: 'var(--font)',
  letterSpacing: 'var(--tracking)', transition: 'border-color var(--t-fast)',
}

const PartnerOnboarding: React.FC<PartnerOnboardingProps> = ({ onNavigateToDashboard }) => {
  const { user, profile } = useAuth()
  const [step, setStep] = useState(1)
  const [licenseType, setLicenseType] = useState('FSSAI License')
  const [licenseNumber, setLicenseNumber] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [verification, setVerification] = useState<any>(null)

  useEffect(() => {
    if (user) checkVerificationStatus()
  }, [user])

  const checkVerificationStatus = async () => {
    const { data, error } = await supabase
      .from('partner_verifications').select('*').eq('user_id', user?.id).single()
    if (!error && data) {
      setVerification(data)
      if (data.status === 'approved') setStep(3)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!licenseNumber.trim()) return
    setIsSubmitting(true)
    const { error } = await supabase.from('partner_verifications').insert({
      user_id: user?.id, license_type: licenseType, license_number: licenseNumber.trim(),
    })
    if (!error) { await checkVerificationStatus(); setStep(3) }
    setIsSubmitting(false)
  }

  if (profile?.role === 'partner' || verification?.status === 'approved') {
    return (
      <div style={{ textAlign: 'center', padding: '2rem 0' }}>
        <div style={{
          width: 72, height: 72, borderRadius: 'var(--r-xl)',
          background: 'var(--bg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--text-1)', margin: '0 auto 1.75rem', border: '1px solid var(--sep-2)',
        }}>
          <CheckCircle2 size={36} strokeWidth={1.5} />
        </div>
        <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '0.75rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking-tight)' }}>
          Partner Account Active
        </h3>
        <p style={{ color: 'var(--text-3)', fontSize: '0.875rem', fontWeight: '400', maxWidth: 380, margin: '0 auto 2rem', lineHeight: '1.6' }}>
          Your business is verified. Access the dashboard to manage your cafe, timings, and discounts.
        </p>
        <button
          onClick={onNavigateToDashboard}
          style={{
            padding: '0.875rem 2rem', background: 'var(--accent)', color: 'var(--accent-fg)',
            border: 'none', borderRadius: 'var(--r-lg)', fontWeight: '600', cursor: 'pointer',
            fontFamily: 'var(--font)', fontSize: '0.875rem', letterSpacing: 'var(--tracking)',
            transition: 'opacity var(--t-fast)',
          }}
        >
          Open Business Dashboard
        </button>
      </div>
    )
  }

  return (
    <section>
      <header style={{ marginBottom: '2rem' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking)', marginBottom: '0.4rem' }}>
          <Briefcase size={18} strokeWidth={2} />
          Become a Cafe Partner
        </h3>
        <p style={{ color: 'var(--text-3)', fontSize: '0.85rem', fontWeight: '400', lineHeight: '1.55' }}>
          Connect your restaurant to reach students on campus.
        </p>
      </header>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div key="intro" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <div style={{ background: 'var(--bg-3)', padding: '1.25rem', borderRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)', marginBottom: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <FeatureRow icon={<Shield size={16} strokeWidth={2} />} title="Official Verification" body="We require legal documentation (FSSAI/GST) to maintain community trust." />
              <FeatureRow icon={<FileText size={16} strokeWidth={2} />} title="Exclusive Access" body="Upload timings, set coupons, and manage your restaurant's digital presence." />
            </div>
            <button
              onClick={() => setStep(2)}
              style={{
                width: '100%', padding: '0.875rem', background: 'var(--accent)', color: 'var(--accent-fg)',
                border: 'none', borderRadius: 'var(--r-lg)', fontWeight: '600', cursor: 'pointer',
                fontFamily: 'var(--font)', fontSize: '0.875rem', letterSpacing: 'var(--tracking)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
              }}
            >
              Start Onboarding <ArrowRight size={15} strokeWidth={2} />
            </button>
          </motion.div>
        )}

        {step === 2 && (
          <motion.form key="form" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onSubmit={handleSubmit}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '1.5rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-3)', marginBottom: '0.4rem' }}>
                  License Type
                </label>
                <select
                  value={licenseType} onChange={e => setLicenseType(e.target.value)}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                  onFocus={e => e.target.style.borderColor = 'var(--sep)'}
                  onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
                >
                  <option>FSSAI License</option>
                  <option>GST Registration</option>
                  <option>Trade License</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-3)', marginBottom: '0.4rem' }}>
                  License Number
                </label>
                <input
                  type="text" placeholder="e.g. 12345678901234"
                  value={licenseNumber} onChange={e => setLicenseNumber(e.target.value)}
                  style={inputStyle}
                  onFocus={e => e.target.style.borderColor = 'var(--sep)'}
                  onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
                />
              </div>

              <div style={{
                border: '1px dashed var(--sep)', padding: '1.75rem', borderRadius: 'var(--r-xl)',
                textAlign: 'center', cursor: 'pointer', background: 'var(--bg-3)',
              }}>
                <Upload size={24} strokeWidth={1.5} color="var(--text-3)" style={{ marginBottom: '0.625rem' }} />
                <p style={{ fontSize: '0.82rem', fontWeight: '500', color: 'var(--text-3)' }}>Upload license copy (.pdf, .jpg)</p>
                <p style={{ fontSize: '0.68rem', color: 'var(--text-3)', marginTop: '0.2rem', opacity: 0.6 }}>Mock upload — prototype only</p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                type="button" onClick={() => setStep(1)}
                style={{
                  flex: 1, padding: '0.875rem', background: 'var(--bg-3)', color: 'var(--text-1)',
                  border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)', fontWeight: '500',
                  cursor: 'pointer', fontFamily: 'var(--font)', fontSize: '0.875rem', letterSpacing: 'var(--tracking)',
                }}
              >
                Back
              </button>
              <button
                disabled={isSubmitting || !licenseNumber.trim()} type="submit"
                style={{
                  flex: 2, padding: '0.875rem',
                  background: (isSubmitting || !licenseNumber.trim()) ? 'var(--bg-4)' : 'var(--accent)',
                  color: (isSubmitting || !licenseNumber.trim()) ? 'var(--text-3)' : 'var(--accent-fg)',
                  border: 'none', borderRadius: 'var(--r-lg)', fontWeight: '600',
                  cursor: (isSubmitting || !licenseNumber.trim()) ? 'default' : 'pointer',
                  fontFamily: 'var(--font)', fontSize: '0.875rem', letterSpacing: 'var(--tracking)',
                  opacity: (isSubmitting || !licenseNumber.trim()) ? 0.6 : 1, transition: 'background var(--t)',
                }}
              >
                {isSubmitting ? 'Verifying…' : 'Submit for Verification'}
              </button>
            </div>

            <div style={{ marginTop: '1.25rem', display: 'flex', gap: '0.4rem', color: 'var(--text-3)', fontSize: '0.72rem', fontWeight: '500', alignItems: 'center', justifyContent: 'center' }}>
              <AlertCircle size={12} strokeWidth={2} />
              Auto-approved in development mode
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  )
}

const FeatureRow = ({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) => (
  <div style={{ display: 'flex', gap: '0.875rem', alignItems: 'flex-start' }}>
    <div style={{ width: 32, height: 32, background: 'var(--bg-4)', borderRadius: 'var(--r-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-2)', flexShrink: 0 }}>
      {icon}
    </div>
    <div>
      <h4 style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--text-1)', letterSpacing: 'var(--tracking)', marginBottom: '0.2rem' }}>{title}</h4>
      <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', lineHeight: '1.55', fontWeight: '400' }}>{body}</p>
    </div>
  </div>
)

export default PartnerOnboarding
