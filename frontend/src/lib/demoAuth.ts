import type { UserProfile } from '../types'

export interface DemoAccount { role: string; email: string; password: string; user: UserProfile }

const department = 'Computer Science'

export const demoAccounts: DemoAccount[] = [
  { role: 'Student', email: 'student@example.edu', password: 'student123', user: { id: 101, fullName: 'Saad Shaikh', email: 'student@example.edu', role: 'STUDENT', department, yearOfStudy: 'Year 3', division: 'A', phoneNumber: null } },
  { role: 'Faculty', email: 'faculty@example.edu', password: 'faculty123', user: { id: 201, fullName: 'Dr. Meera Iyer', email: 'faculty@example.edu', role: 'FACULTY', department, yearOfStudy: null, division: null, phoneNumber: null } },
  { role: 'Administrator', email: 'admin@example.edu', password: 'admin123', user: { id: 301, fullName: 'Priya Desai', email: 'admin@example.edu', role: 'ADMIN', department, yearOfStudy: null, division: null, phoneNumber: null } },
  { role: 'Department lead', email: 'lead@example.edu', password: 'lead123', user: { id: 401, fullName: 'Dr. Vikram Rao', email: 'lead@example.edu', role: 'HOD', department, yearOfStudy: null, division: null, phoneNumber: null } },
]
