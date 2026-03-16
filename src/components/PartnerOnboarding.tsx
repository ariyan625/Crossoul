import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { Briefcase, Shield, CheckCircle2, Upload, AlertCircle, FileText, ArrowRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const PartnerOnboarding: React.FC = () => {
  const { user, profile } = useAuth()
  const [step, setStep] = useState(1)
  const [licenseType, setLicenseType] = useState('FSSAI')
  const [licenseNumber, setLicenseNumber] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [verification, setVerification] = useState<any>(null)

  useEffect(() => {
    if (user) checkVerificationStatus()
  }, [user])

  const checkVerificationStatus = async () => {
    const { data, error } = await supabase
      .from('partner_verifications')
      .select('*')
      .eq('user_id', user?.id)
      .single()

    if (!error && data) {
      setVerification(data)
      if (data.status === 'approved') setStep(3)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!licenseNumber.trim()) return

    setIsSubmitting(true)
    const { error } = await supabase
      .from('partner_verifications')
      .insert({
        user_id: user?.id,
        license_type: licenseType,
        license_number: licenseNumber.trim()
      })

    if (!error) {
      // The trigger will auto-approve for dev, so we refresh status
      await checkVerificationStatus()
      setStep(3)
    }
    setIsSubmitting(false)
  }

  if (profile?.role === 'partner' || verification?.status === 'approved') {
    return (
      <div style={{ textAlign: 'center', padding: '2rem 0' }}>
        <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#22c55e', margin: '0 auto 2rem' }}>
          <CheckCircle2 size={48} />
        </div>
        <h3 style={{ fontSize: '1.5rem', fontWeight: '900', marginBottom: '1rem' }}>You're an Official Partner!</h3>
        <p style={{ color: '#878a8c', fontWeight: '600', maxWidth: '400px', margin: '0 auto 2rem' }}>
          Your business account is verified. You now have access to the Business Suite to manage your circle.
        </p>
        <button style={{ 
          padding: '1rem 2.5rem', 
          background: 'var(--kindred-gradient)', 
          color: 'white', 
          border: 'none', 
          borderRadius: '16px', 
          fontWeight: '800', 
          cursor: 'pointer',
          boxShadow: '0 10px 20px rgba(123, 45, 142, 0.2)'
        }}>
          Open Business Dashboard
        </button>
      </div>
    )
  }

  return (
    <section>
      <header style={{ marginBottom: '2rem' }}>
        <h3 style={{ fontSize: '1.25rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Briefcase color="var(--kindred-purple)" size={24} />
          Become a Cafe Partner
        </h3>
        <p style={{ color: '#878a8c', fontSize: '0.9rem', fontWeight: '600', marginTop: '0.5rem' }}>
          Connect your restaurant to the digital resonance engine and reach thousands of students.
        </p>
      </header>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div key="intro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div style={{ background: '#f6f7f8', padding: '1.5rem', borderRadius: '16px', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
                <div style={{ background: 'white', padding: '0.5rem', borderRadius: '8px', color: 'var(--kindred-purple)' }}><Shield size={20} /></div>
                <div>
                  <h4 style={{ fontSize: '0.95rem', fontWeight: '800' }}>Official Verification</h4>
                  <p style={{ fontSize: '0.85rem', color: '#878a8c' }}>We require legal documentation (FSSAI/GST) to maintain community trust.</p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <div style={{ background: 'white', padding: '0.5rem', borderRadius: '8px', color: 'var(--kindred-purple)' }}><FileText size={20} /></div>
                <div>
                  <h4 style={{ fontSize: '0.95rem', fontWeight: '800' }}>Exclusive Access</h4>
                  <p style={{ fontSize: '0.85rem', color: '#878a8c' }}>Upload timings, pulse coupons, and manage your restaurant's digital presence.</p>
                </div>
              </div>
            </div>
            <button 
              onClick={() => setStep(2)}
              style={{ width: '100%', padding: '1rem', background: 'black', color: 'white', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
            >
              Start Onboarding <ArrowRight size={20} />
            </button>
          </motion.div>
        )}

        {step === 2 && (
          <motion.form key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onSubmit={handleSubmit}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '2rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', marginBottom: '0.5rem' }}>License Type</label>
                <select 
                  value={licenseType}
                  onChange={(e) => setLicenseType(e.target.value)}
                  style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #edeff1', background: '#f6f7f8', fontSize: '0.9rem', outline: 'none', fontWeight: '600' }}
                >
                  <option>FSSAI License</option>
                  <option>GST Registration</option>
                  <option>Trade License</option>
                </select>
              </div>
              
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', marginBottom: '0.5rem' }}>License Number</label>
                <input 
                  type="text" 
                  placeholder="e.g. 12345678901234"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #edeff1', background: '#f6f7f8', fontSize: '0.9rem', outline: 'none' }} 
                />
              </div>

              <div style={{ border: '2px dashed #edeff1', padding: '2rem', borderRadius: '16px', textAlign: 'center' }}>
                <Upload size={32} color="#878a8c" style={{ marginBottom: '1rem' }} />
                <p style={{ fontSize: '0.85rem', fontWeight: '700', color: '#878a8c' }}>Click to upload license copy (.pdf, .jpg)</p>
                <p style={{ fontSize: '0.7rem', color: '#aaaaaa' }}>Mock upload for prototype</p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button 
                type="button"
                onClick={() => setStep(1)}
                style={{ flex: 1, padding: '1rem', background: '#f6f7f8', color: '#1c1c1c', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer' }}
              >
                Back
              </button>
              <button 
                disabled={isSubmitting || !licenseNumber.trim()}
                type="submit"
                style={{ flex: 2, padding: '1rem', background: 'var(--kindred-purple)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', opacity: (isSubmitting || !licenseNumber.trim()) ? 0.6 : 1 }}
              >
                {isSubmitting ? 'Verifying...' : 'Submit for Verification'}
              </button>
            </div>
            
            <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.5rem', color: '#878a8c', fontSize: '0.75rem', fontWeight: '600', alignItems: 'center', justifyContent: 'center' }}>
              <AlertCircle size={14} />
              Approved within minutes during development
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  )
}

export default PartnerOnboarding
