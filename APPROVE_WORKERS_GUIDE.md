# 🔐 How to Approve Worker Verification

## ⚡ **Quick Method (Recommended for Testing)**

### **Using Database Command:**

```powershell
# Open Command Prompt or PowerShell
psql -U postgres -d errandhub

# Then run:
UPDATE worker_profiles SET verification_status = 'verified' WHERE verification_status = 'pending';

# Check result:
SELECT u.full_name, u.email, wp.verification_status FROM worker_profiles wp JOIN users u ON wp.user_id = u.user_id;

# Exit:
\q
```

**Then refresh your browser!** ✅

---

## 🎯 **Alternative Methods**

### **Method 1: Run SQL File (Easiest)**

```powershell
# Navigate to your project folder
cd "C:\Users\gunda\OneDrive\Desktop\errand hub"

# Run the approval script
psql -U postgres -d errandhub -f approve-worker.sql
```

---

### **Method 2: Use pgAdmin (GUI)**

1. Open **pgAdmin 4**
2. Connect to your PostgreSQL server
3. Navigate to: **Servers → PostgreSQL → Databases → errandhub**
4. Click **Tools → Query Tool**
5. Paste this:
   ```sql
   UPDATE worker_profiles 
   SET verification_status = 'verified' 
   WHERE verification_status = 'pending';
   ```
6. Click **Execute** (F5)

---

### **Method 3: Admin Dashboard (Future)**

**I just created an Admin Panel for you!**

#### **Setup Admin Account:**

```sql
-- Connect to database
psql -U postgres -d errandhub

-- Create admin user
INSERT INTO users (full_name, email, phone_number, password_hash, role, email_verified, phone_verified)
VALUES ('Admin User', 'admin@errandhub.com', '+1234567890', 
        '$2a$10$YourHashedPasswordHere', 'admin', true, true);

-- Exit
\q
```

#### **Then access:**
1. Login at: http://localhost:3000
2. Email: `admin@errandhub.com`
3. Go to: **Admin Dashboard → Verify Workers**
4. Click **"Approve Worker"** button

---

## 📋 **Check Worker Status**

### **SQL Query:**
```sql
SELECT 
    u.full_name as "Worker Name",
    u.email as "Email",
    wp.verification_status as "Status",
    wp.availability_status as "Availability",
    wp.created_at as "Registered On"
FROM worker_profiles wp
JOIN users u ON wp.user_id = u.user_id
ORDER BY wp.created_at DESC;
```

---

## 🔄 **What Happens After Approval?**

1. ✅ **Verification badge removed** from worker dashboard
2. ✅ **"Go Online" button enabled**
3. ✅ **Worker can now accept paid errands**
4. ✅ **Worker appears in nearby searches**

---

## 🎓 **Understanding Verification Statuses**

| Status | Meaning | Can Accept Errands? |
|--------|---------|-------------------|
| **pending** | Just registered, awaiting review | ❌ No |
| **under_review** | Admin is reviewing | ❌ No |
| **verified** | Approved, can work | ✅ Yes |
| **rejected** | Application rejected | ❌ No |
| **suspended** | Temporarily suspended | ❌ No |

---

## 🚀 **Quick Test Flow**

1. **Approve Worker:**
   ```powershell
   psql -U postgres -d errandhub -c "UPDATE worker_profiles SET verification_status = 'verified' WHERE verification_status = 'pending';"
   ```

2. **Refresh Browser** (F5)

3. **Worker Dashboard:**
   - Yellow warning disappears ✅
   - "Go Online" button is active ✅

4. **Click "Go Online"**

5. **Go to "Available Requests"**

6. **See nearby errands!**

---

## 💡 **For Production Use**

### **Option 1: Build Admin Dashboard**
- I've created the foundation for you
- Complete the admin login flow
- Add verification review interface
- Add document upload & review

### **Option 2: Automated Verification**
- Integrate identity verification service (e.g., Onfido, Jumio)
- Use DigiLocker (India)
- Automated background checks

### **Option 3: Manual Review Process**
- Workers submit documents
- Admin reviews via dashboard
- Approve/reject with reason
- Notify workers via email/SMS

---

## 🔧 **Troubleshooting**

### **"Worker still showing pending after approval"**
**Solution**: 
- Clear browser cache (Ctrl + Shift + Del)
- Logout and login again
- Check database: `SELECT verification_status FROM worker_profiles;`

### **"Can't connect to database"**
**Solution**:
- Verify PostgreSQL is running: `Get-Service postgresql*`
- Check password in `backend/.env`
- Test connection: `psql -U postgres -d errandhub`

### **"pgAdmin can't find database"**
**Solution**:
- Refresh pgAdmin connection
- Check database exists: `psql -U postgres -l`

---

## 📝 **SQL Cheat Sheet**

```sql
-- Approve all pending
UPDATE worker_profiles SET verification_status = 'verified' WHERE verification_status = 'pending';

-- Approve specific worker by email
UPDATE worker_profiles SET verification_status = 'verified' WHERE user_id = (SELECT user_id FROM users WHERE email = 'worker@email.com');

-- Suspend worker
UPDATE worker_profiles SET verification_status = 'suspended' WHERE user_id = (SELECT user_id FROM users WHERE email = 'worker@email.com');

-- Check all workers
SELECT u.full_name, u.email, wp.verification_status FROM worker_profiles wp JOIN users u ON wp.user_id = u.user_id;

-- Count by status
SELECT verification_status, COUNT(*) FROM worker_profiles GROUP BY verification_status;
```

---

## ✨ **You're All Set!**

After approval, your worker can:
- ✅ Go online/offline
- ✅ See nearby errand requests
- ✅ Accept errands
- ✅ Earn money with 10% commission

**Happy Testing!** 🚀
