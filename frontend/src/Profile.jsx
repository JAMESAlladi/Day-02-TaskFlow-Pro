import { useState } from 'react'

export default function Profile({me,api,update,exit}) {
  const [busy,lock]=useState(false)
  const [message,notify]=useState('')
  async function resend() {
    lock(true)
    try {
      await api('auth/verify/send/', {})
      notify('Check your inbox. Allow a minute before requesting another link.')
    } catch { notify('Could not request verification. Try again later.') }
    finally { lock(false) }
  }
  async function save(event) {
    event.preventDefault()
    const form=event.currentTarget
    const fields=new FormData(form)
    lock(true)
    notify('')
    try {
      if(fields.has('current_password')){
        const {current_password,new_password,confirm}=Object.fromEntries(fields)
        if(new_password!==confirm) throw Error('The new passwords do not match.')
        await api('auth/password/',{current_password,new_password})
        window.alert('Password changed. Please sign in again.')
        exit(null)
        return
      }
      const remove=event.nativeEvent.submitter?.value==='remove'
      if(!fields.get('profile_picture').size) fields.delete('profile_picture')
      const profile=await api('auth/profile/',remove?{profile_picture:null}:fields,'PATCH')
      update(profile)
      form.elements.profile_picture.value=''
      notify(remove?'Photo removed.':'Profile saved.')
    } catch(e){notify(e.message)}
    finally{lock(false)}
  }
  return <>
    <p role="status" className="sticky top-0 bg-[var(--panel)]">{message}</p>
    <section className="charts">
      <form onSubmit={save} style={{width:'100%',maxHeight:'none'}}>
        <h2>Personal information</h2>
        {me.avatar&&<img className="size-20 object-cover rounded-full" src={me.avatar} alt="Profile"/>}
        <p>{me.email}</p>
        {me.is_email_verified ? <p>Email verified</p> :
          <button type="button" disabled={busy} onClick={resend}>Send verification email</button>}
        <label>Profile photo · JPEG, PNG or WebP, up to 5 MB<input type="file" name="profile_picture" accept="image/jpeg,image/png,image/webp"/></label>
        {me.avatar&&<button disabled={busy} value="remove">Remove photo</button>}
        <label>First name<input name="first_name" maxLength={150} defaultValue={me.first_name}/></label>
        <label>Last name<input name="last_name" maxLength={150} defaultValue={me.last_name}/></label>
        <label>Phone number<input type="tel" name="phone_number" maxLength={25} defaultValue={me.phone_number}/></label>
        <button className="primary" disabled={busy}>Save profile</button>
      </form>
      <form onSubmit={save} style={{width:'100%',maxHeight:'none'}}>
        <h2>Change password</h2>
        <p>Changing your password signs you out on all devices.</p>
        <label>Current password<input required name="current_password" type="password" autoComplete="current-password"/></label>
        <label>New password<input required name="new_password" type="password" autoComplete="new-password"/></label>
        <label>Confirm new password<input required name="confirm" type="password" autoComplete="new-password"/></label>
        <button className="primary" disabled={busy}>Change password</button>
      </form>
    </section>
  </>
}
