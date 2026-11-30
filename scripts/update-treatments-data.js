const fs = require('fs');
const path = require('path');

// LEGACY ONE-OFF SCRIPT — DO NOT RUN.
// This was used once to seed data/treatments.json from the content PDFs.
// Its embedded snapshot is now stale: it lacks every campaign's
// aboutDetailed.image and services.images, so running it would silently revert
// the live campaign imagery. data/treatments.json is the source of truth —
// edit it directly, then run `npm run generate`. (Migration safeguard, see MIGRATION.md.)
if (!process.argv.includes('--overwrite-with-stale-legacy-snapshot')) {
    console.error('Refusing to run: scripts/update-treatments-data.js is a stale legacy seed script.\n' +
        'Edit data/treatments.json directly and run `npm run generate`. See MIGRATION.md.');
    process.exit(1);
}

const treatments = {
  "mtp": {
    "title": "Private & Compassionate MTP Care | Kimaya Gynec & Fertility Center",
    "metaDescription": "Receive confidential medical guidance and supportive gynecological care in a safe, respectful, and non-judgmental environment at Kimaya Center.",
    "hero": {
      "title": "Private, Compassionate MTP Care Begins Here",
      "description": "Receive confidential medical guidance and supportive gynecological care in a safe, respectful and non-judgmental environment.",
      "ctaText": "Book Confidential Consultation",
      "image": "images/hero-section-images/mtp.svg"
    },
    "aboutIntro": {
      "subtitle": "Confidential Care",
      "heading": "Confidential Care With Trusted Medical Guidance",
      "body": "Every situation is personal. At Kimaya, we provide private consultations, appropriate medical evaluation and clear guidance to help you understand the medically suitable options for your individual circumstances.",
      "highlights": [
        "Confidential Consultations",
        "Personalized Medical Guidance",
        "Compassionate Care & Support"
      ],
      "statCard": {
        "number": "10K+",
        "label": "Women Supported"
      }
    },
    "aboutDetailed": {
      "heading": "Supportive Care When You Need It Most",
      "body": "Our approach focuses on privacy, safety and individualized medical care. Your gynecologist evaluates your pregnancy, medical history and overall health before discussing appropriate next steps.",
      "features": [
        {
          "title": "Private & Respectful Care",
          "description": "Discuss your concerns in a confidential environment."
        },
        {
          "title": "Medically Guided Decisions",
          "description": "Receive recommendations based on appropriate clinical evaluation."
        }
      ],
      "experienceBadge": {
        "number": "12+",
        "label": "Years Experience"
      }
    },
    "doctors": {
      "heading": "Meet Your Gynecology Specialist",
      "list": [
        {
          "name": "Dr. Samhitha Alukur",
          "designation": "Senior Gynecologist & Specialist",
          "image": "images/doctors/sam.svg"
        }
      ]
    },
    "howItWorks": {
      "heading": "What to Expect During Your Consultation",
      "steps": [
        {
          "title": "Book Your Consultation",
          "description": "Schedule a private appointment at your convenience."
        },
        {
          "title": "Meet Your Gynecologist",
          "description": "Discuss your concerns and medical history confidentially."
        },
        {
          "title": "Medical Evaluation",
          "description": "Receive appropriate examination or investigations as advised."
        },
        {
          "title": "Understand Your Options",
          "description": "Discuss medically appropriate next steps and follow-up care."
        }
      ]
    },
    "services": {
      "heading": "Comprehensive MTP & Women’s Health Support",
      "cards": [
        {
          "title": "Pregnancy Evaluation",
          "description": "Clinical evaluation to understand pregnancy status and individual medical needs."
        },
        {
          "title": "MTP Consultation",
          "description": "Confidential consultation and medically appropriate guidance based on your condition."
        },
        {
          "title": "Follow-Up Care",
          "description": "Guidance focused on recovery and reproductive health."
        }
      ]
    },
    "whyChooseUs": {
      "heading": "Why Women Choose Kimaya",
      "points": [
        {
          "title": "Confidential Care",
          "description": "Your privacy and dignity remain a priority throughout your consultation."
        },
        {
          "title": "Experienced Gynecology Care",
          "description": "Receive professional evaluation and appropriate medical guidance."
        },
        {
          "title": "Personalized Approach",
          "description": "Every patient’s circumstances and medical needs are different."
        },
        {
          "title": "Compassionate Support",
          "description": "Respectful, non-judgmental care throughout your consultation."
        }
      ]
    },
    "testimonials": {
      "heading": "Experiences of Care & Support",
      "list": [
        {
          "title": "Confidential & Empathetic",
          "quote": "Dr. Samhitha and the team provided compassionate care and complete privacy during my consultation.",
          "author": "Anonymized Patient",
          "type": "Gynecology Care",
          "avatar": "images/user-01.jpg"
        },
        {
          "title": "Supportive Guidance",
          "quote": "Felt completely safe and respected. Clear explanations and professional treatment guidance.",
          "author": "Verified Patient",
          "type": "Women's Health",
          "avatar": "images/user-02.jpg"
        }
      ]
    },
    "faqs": {
      "intro": "Have questions? Our gynecology team can help you understand the next steps.",
      "list": [
        {
          "question": "Is my consultation confidential?",
          "answer": "Patient consultations and medical information are handled privately."
        },
        {
          "question": "What happens during the first consultation?",
          "answer": "Your doctor will discuss your medical history and may recommend appropriate evaluation before discussing options."
        },
        {
          "question": "Can I choose a treatment before seeing the doctor?",
          "answer": "Treatment depends on individual medical factors and should be determined after clinical evaluation."
        },
        {
          "question": "Should I bring previous reports?",
          "answer": "Yes. Bring any scans, test results, prescriptions or relevant medical records you have."
        }
      ]
    }
  },
  "fertility": {
    "title": "Fertility Care & IVF Specialists | Kimaya Gynec & Fertility Center",
    "metaDescription": "Take the first step toward understanding your fertility with personalized evaluation, compassionate care, and expert guidance at Kimaya.",
    "hero": {
      "title": "Your Journey to Parenthood Begins Here",
      "description": "Take the first step toward understanding your fertility with personalized evaluation, compassionate care and expert guidance.",
      "ctaText": "Book Fertility Consultation",
      "image": "images/hero-section-images/fertility.svg"
    },
    "aboutIntro": {
      "subtitle": "Fertility Care",
      "heading": "Your Path to Parenthood Begins With Trusted Care",
      "body": "Start your fertility journey with personalized evaluation, appropriate treatment guidance and compassionate support at every step.",
      "highlights": [
        "Fertility Specialists",
        "Personalized Treatment Plans",
        "Continuous Care & Support"
      ],
      "statCard": {
        "number": "10K+",
        "label": "Parenthood Journeys"
      }
    },
    "aboutDetailed": {
      "heading": "Your Trusted Partner in Fertility Care",
      "body": "Every fertility journey is different. We focus on understanding the factors affecting conception and creating a personalized plan based on your individual circumstances.",
      "features": [
        {
          "title": "Comprehensive Fertility Evaluation",
          "description": "Understand possible factors affecting conception."
        },
        {
          "title": "Personalized Fertility Planning",
          "description": "Treatment recommendations based on your evaluation and reproductive goals."
        }
      ],
      "experienceBadge": {
        "number": "12+",
        "label": "Years Experience"
      }
    },
    "doctors": {
      "heading": "Meet Our Fertility Specialists",
      "list": [
        {
          "name": "Dr. Samhitha Alukur",
          "designation": "Fertility Specialist & Gynecologist",
          "image": "images/doctors/sam.svg"
        }
      ]
    },
    "howItWorks": {
      "heading": "A Simple Guide to Your Fertility Journey",
      "steps": [
        {
          "title": "Book Fertility Consultation",
          "description": "Schedule your first appointment."
        },
        {
          "title": "Meet Your Specialist",
          "description": "Discuss your medical and reproductive history."
        },
        {
          "title": "Complete Recommended Evaluation",
          "description": "Undergo investigations advised for your individual situation."
        },
        {
          "title": "Receive Your Personalized Fertility Plan",
          "description": "Discuss appropriate next steps based on the evaluation."
        }
      ]
    },
    "services": {
      "heading": "Specialized Fertility Solutions",
      "cards": [
        {
          "title": "IVF (In Vitro Fertilization)",
          "description": "Assisted reproductive treatment in which fertilization takes place outside the body before embryo transfer."
        },
        {
          "title": "Egg Freezing",
          "description": "A fertility preservation option for women considering pregnancy in the future."
        },
        {
          "title": "IUI (Intrauterine Insemination)",
          "description": "A fertility procedure in which prepared sperm is placed into the uterus around the time of ovulation."
        }
      ]
    },
    "whyChooseUs": {
      "heading": "Why Families Trust Us",
      "points": [
        {
          "title": "Advanced Fertility Care",
          "description": "Evidence-based evaluation and treatment planning."
        },
        {
          "title": "Experienced Specialists",
          "description": "Care guided by qualified fertility professionals."
        },
        {
          "title": "Personalized Care Protocols",
          "description": "Recommendations tailored to individual circumstances."
        },
        {
          "title": "Compassionate Emotional Support",
          "description": "Supportive care throughout the fertility journey."
        }
      ]
    },
    "testimonials": {
      "heading": "Stories of Hope & Happiness",
      "list": [
        {
          "title": "Grateful for Expert Care",
          "quote": "Dr. Samhitha provided reassuring answers and structured fertility planning when we were feeling overwhelmed.",
          "author": "Priya & Rahul M.",
          "type": "Fertility Care",
          "avatar": "images/user-01.jpg"
        },
        {
          "title": "Personalized Approach",
          "quote": "The entire team treated us like family and guided us with hope and medical clarity.",
          "author": "Kavitha S.",
          "type": "IVF Consultation",
          "avatar": "images/user-02.jpg"
        }
      ]
    },
    "faqs": {
      "intro": "Have questions about fertility evaluation? Here are answers to common queries.",
      "list": [
        {
          "question": "What happens during a fertility evaluation?",
          "answer": "Your specialist reviews your medical and reproductive history and may recommend investigations for one or both partners, depending on the situation."
        },
        {
          "question": "When should we consult a fertility specialist?",
          "answer": "The appropriate timing depends on factors such as age, how long you have been trying to conceive and relevant medical history."
        },
        {
          "question": "Does fertility evaluation involve both partners?",
          "answer": "Often, yes. Fertility can be influenced by female factors, male factors, both or sometimes remain unexplained."
        },
        {
          "question": "What is IVF?",
          "answer": "IVF is an assisted reproductive treatment in which eggs and sperm are combined outside the body, with an embryo subsequently transferred to the uterus when appropriate."
        },
        {
          "question": "What is IUI?",
          "answer": "IUI is a procedure in which prepared sperm is placed into the uterus around the time of ovulation."
        },
        {
          "question": "What is egg freezing?",
          "answer": "Egg freezing is a fertility preservation option in which eggs are collected and stored for possible future use."
        },
        {
          "question": "How do I get started?",
          "answer": "Book a fertility consultation to discuss your history, concerns and appropriate next steps."
        }
      ]
    }
  },
  "uterus-fibroids": {
    "title": "Personalized Fibroid Care | Kimaya Gynec & Fertility Center",
    "metaDescription": "Get evaluated for heavy periods, pelvic pain and other fibroid-related concerns with personalized gynecological care at Kimaya.",
    "hero": {
      "title": "Find the Right Care for Uterine Fibroids",
      "description": "Get evaluated for heavy periods, pelvic pain and other fibroid-related concerns with personalized gynecological care.",
      "ctaText": "Book Fibroid Consultation",
      "image": "images/hero-section-images/uterus.svg"
    },
    "aboutIntro": {
      "subtitle": "Fibroid Care",
      "heading": "Personalized Fibroid Care Starts With the Right Diagnosis",
      "body": "Fibroids can affect every woman differently. We focus on understanding your symptoms, fibroid characteristics and reproductive goals before discussing suitable treatment options.",
      "highlights": [
        "Detailed Fibroid Evaluation",
        "Personalized Treatment Plans",
        "Continued Gynecology Care"
      ],
      "statCard": {
        "number": "10K+",
        "label": "Gynecology Patients Treated"
      }
    },
    "aboutDetailed": {
      "heading": "Your Trusted Partner in Fibroid Care",
      "body": "From diagnosis to treatment planning, Kimaya provides individualized gynecological care for women experiencing uterine fibroids and related symptoms.",
      "features": [
        {
          "title": "Comprehensive Evaluation",
          "description": "Understand the size, number and location of your fibroids."
        },
        {
          "title": "Treatment Focused on You",
          "description": "Treatment planning considers symptoms, overall health and future pregnancy goals."
        }
      ],
      "experienceBadge": {
        "number": "12+",
        "label": "Years Experience"
      }
    },
    "doctors": {
      "heading": "Meet Our Specialists",
      "list": [
        {
          "name": "Dr. Samhitha Alukur",
          "designation": "Gynecologist & Fertility Specialist",
          "image": "images/doctors/sam.svg"
        },
        {
          "name": "Dr. Juhul Patel",
          "designation": "Advanced Laparoscopic Pelvic Surgeon",
          "image": "images/doctors/juhul.svg"
        }
      ]
    },
    "howItWorks": {
      "heading": "A Simple Guide to Your Fibroid Care Journey",
      "steps": [
        {
          "title": "Book Consultation",
          "description": "Tell us about your symptoms."
        },
        {
          "title": "Meet Your Specialist",
          "description": "Discuss menstrual, fertility and health concerns."
        },
        {
          "title": "Get Evaluated",
          "description": "Appropriate examination, ultrasound or tests may be recommended."
        },
        {
          "title": "Plan Your Treatment",
          "description": "Understand suitable medical or surgical options."
        }
      ]
    },
    "services": {
      "heading": "Specialized Fibroid Care",
      "cards": [
        {
          "title": "Fibroid Evaluation",
          "description": "Assessment of symptoms, fibroid size, number and location."
        },
        {
          "title": "Medical Management",
          "description": "Non-surgical management may be considered when clinically appropriate."
        },
        {
          "title": "Surgical Evaluation",
          "description": "Understand whether myomectomy or another treatment may be suitable."
        }
      ]
    },
    "whyChooseUs": {
      "heading": "Why Women Trust Us for Fibroid Care",
      "points": [
        {
          "title": "Detailed Diagnosis",
          "description": "Treatment begins with understanding your condition."
        },
        {
          "title": "Personalized Care",
          "description": "No two fibroid cases are exactly the same."
        },
        {
          "title": "Fertility-Conscious Planning",
          "description": "Future pregnancy goals are considered when relevant."
        },
        {
          "title": "Continued Support",
          "description": "Guidance from diagnosis through treatment and follow-up."
        }
      ]
    },
    "testimonials": {
      "heading": "Stories of Relief & Recovery",
      "list": [
        {
          "title": "Relief & Clear Diagnosis",
          "quote": "Understanding my fibroid size and treatment options gave me immense peace of mind.",
          "author": "Sunitha R.",
          "type": "Fibroid Care",
          "avatar": "images/user-01.jpg"
        },
        {
          "title": "Compassionate & Professional",
          "quote": "Dr. Samhitha & Dr. Juhul explained non-surgical vs surgical options clearly and compassionately.",
          "author": "Meera K.",
          "type": "Gynecology Care",
          "avatar": "images/user-02.jpg"
        }
      ]
    },
    "faqs": {
      "intro": "Have questions about uterine fibroids? Here are common queries.",
      "list": [
        {
          "question": "Do all fibroids need treatment?",
          "answer": "No. Management depends on symptoms, size, location and other individual factors."
        },
        {
          "question": "Can fibroids cause heavy periods?",
          "answer": "Some fibroids can be associated with heavy or prolonged menstrual bleeding."
        },
        {
          "question": "Can fibroids affect fertility?",
          "answer": "Certain fibroids may affect fertility depending on their size and location."
        },
        {
          "question": "Do all fibroids require surgery?",
          "answer": "No. Your gynecologist can determine whether observation, medical management or surgical treatment may be appropriate."
        }
      ]
    }
  },
  "hysterectomy": {
    "title": "Considering Hysterectomy? | Kimaya Gynec & Fertility Center",
    "metaDescription": "Get a detailed gynecological evaluation and understand why surgery may be recommended and what treatment options are appropriate.",
    "hero": {
      "title": "Considering Hysterectomy? Understand Your Options",
      "description": "Get a detailed gynecological evaluation and understand why surgery may be recommended and what treatment options may be appropriate.",
      "ctaText": "Book Surgical Consultation",
      "image": "images/hero-section-images/hestorectomy.svg"
    },
    "aboutIntro": {
      "subtitle": "Surgical Care",
      "heading": "Make an Informed Decision About Your Treatment",
      "body": "Hysterectomy is an important medical decision. We help you understand your diagnosis, available options and what to expect before proceeding.",
      "highlights": [
        "Detailed Surgical Evaluation",
        "Personalized Treatment Planning",
        "Pre- & Post-Surgery Support"
      ],
      "statCard": {
        "number": "10K+",
        "label": "Gynecology Patients Treated"
      }
    },
    "aboutDetailed": {
      "heading": "Trusted Gynecological Surgical Care",
      "body": "Our approach begins with understanding your symptoms, diagnosis, medical history and previous reports before discussing whether surgery may be appropriate.",
      "features": [
        {
          "title": "Comprehensive Evaluation",
          "description": "Understand why hysterectomy has been recommended."
        },
        {
          "title": "Informed Treatment Decisions",
          "description": "Discuss appropriate treatment and surgical options."
        }
      ],
      "experienceBadge": {
        "number": "12+",
        "label": "Years Experience"
      }
    },
    "doctors": {
      "heading": "Meet Our Surgical Specialists",
      "list": [
        {
          "name": "Dr. Samhitha Alukur",
          "designation": "Gynecologist & Specialist",
          "image": "images/doctors/sam.svg"
        },
        {
          "name": "Dr. Juhul Patel",
          "designation": "Advanced Laparoscopic Pelvic Surgeon",
          "image": "images/doctors/juhul.svg"
        }
      ]
    },
    "howItWorks": {
      "heading": "Your Journey From Consultation to Recovery",
      "steps": [
        {
          "title": "Book Surgical Consultation",
          "description": "Schedule an appointment and bring relevant reports."
        },
        {
          "title": "Review Reports & Diagnosis",
          "description": "Your specialist evaluates your symptoms, diagnosis and previous investigations."
        },
        {
          "title": "Discuss Treatment Options",
          "description": "Understand whether surgery or another approach may be appropriate."
        },
        {
          "title": "Treatment & Follow-Up",
          "description": "Receive appropriate treatment and structured recovery guidance."
        }
      ]
    },
    "services": {
      "heading": "Comprehensive Surgical Gynecology Care",
      "cards": [
        {
          "title": "Hysterectomy Evaluation",
          "description": "Understand whether hysterectomy may be appropriate for your condition."
        },
        {
          "title": "Laparoscopic Gynecology",
          "description": "Minimally invasive surgical approaches may be considered when clinically suitable."
        },
        {
          "title": "Post-Surgical Care",
          "description": "Guidance through recovery and follow-up after treatment."
        }
      ]
    },
    "whyChooseUs": {
      "heading": "Why Patients Trust Us for Surgical Care",
      "points": [
        {
          "title": "Detailed Evaluation",
          "description": "Understand your condition before deciding on surgery."
        },
        {
          "title": "Experienced Surgical Team",
          "description": "Gynecological and laparoscopic expertise, subject to verified credentials."
        },
        {
          "title": "Personalized Surgical Planning",
          "description": "Treatment selected according to individual medical needs."
        },
        {
          "title": "Recovery Support",
          "description": "Guidance before and after treatment."
        }
      ]
    },
    "testimonials": {
      "heading": "Stories of Care & Recovery",
      "list": [
        {
          "title": "Clear Guidance & Comfort",
          "quote": "The doctors took the time to evaluate my reports and answer every question before discussing surgical recommendations.",
          "author": "Lakshmi N.",
          "type": "Surgical Care",
          "avatar": "images/user-01.jpg"
        },
        {
          "title": "Smooth Recovery",
          "quote": "Post-surgery recovery support was exceptional. Highly professional and compassionate team.",
          "author": "Radhika P.",
          "type": "Gynecology Surgery",
          "avatar": "images/user-02.jpg"
        }
      ]
    },
    "faqs": {
      "intro": "Have questions regarding hysterectomy? Here are answers to common questions.",
      "list": [
        {
          "question": "Why might a hysterectomy be recommended?",
          "answer": "A hysterectomy may be considered for certain gynecological conditions when symptoms, diagnosis and individual circumstances make it clinically appropriate."
        },
        {
          "question": "Is hysterectomy the only treatment for fibroids?",
          "answer": "Not necessarily. Treatment depends on symptoms, fibroid characteristics, overall health and individual circumstances."
        },
        {
          "question": "Can I seek a second opinion?",
          "answer": "Yes. You can bring your previous reports and discuss the recommendation and available options with another gynecologist."
        },
        {
          "question": "What should I bring to my consultation?",
          "answer": "Bring previous scans, test results, prescriptions, surgical recommendations and relevant medical records."
        },
        {
          "question": "What types of hysterectomy are available?",
          "answer": "Different surgical approaches may be considered depending on the diagnosis and individual clinical factors. Your surgeon can explain which options may be appropriate."
        },
        {
          "question": "How long does recovery take?",
          "answer": "Recovery varies depending on the surgical approach, individual health and clinical circumstances."
        },
        {
          "question": "When can I return to normal activities?",
          "answer": "Your doctor will advise you based on the procedure performed and your individual recovery."
        }
      ]
    }
  },
  "myomectomy": {
    "title": "Fibroid Removal & Uterus-Preserving Care | Kimaya",
    "metaDescription": "Understand whether myomectomy may be an appropriate treatment option for your uterine fibroids at Kimaya Gynec & Fertility Center.",
    "hero": {
      "title": "Fibroid Removal With Uterus-Preserving Care",
      "description": "Understand whether myomectomy may be an appropriate treatment option for your uterine fibroids.",
      "ctaText": "Book Myomectomy Consultation",
      "image": "images/hero-section-images/mtectomy.svg"
    },
    "aboutIntro": {
      "subtitle": "Myomectomy Care",
      "heading": "Personalized Fibroid Treatment Focused on Your Future",
      "body": "Myomectomy is a procedure that removes uterine fibroids while preserving the uterus. Get evaluated to understand whether it may be suitable for your symptoms and reproductive goals.",
      "highlights": [
        "Detailed Fibroid Assessment",
        "Uterus-Preserving Approach",
        "Personalized Surgical Planning"
      ],
      "statCard": {
        "number": "10K+",
        "label": "Fibroid Patients Treated"
      }
    },
    "aboutDetailed": {
      "heading": "Your Trusted Partner in Fibroid Surgery",
      "body": "The right fibroid treatment depends on the size, number and location of fibroids, your symptoms, overall health and future pregnancy plans.",
      "features": [
        {
          "title": "Detailed Fibroid Evaluation",
          "description": "Treatment planning begins with understanding your individual fibroids."
        },
        {
          "title": "Fertility-Conscious Care",
          "description": "Future reproductive goals are considered when discussing treatment."
        }
      ],
      "experienceBadge": {
        "number": "12+",
        "label": "Years Experience"
      }
    },
    "doctors": {
      "heading": "Meet Our Surgical Specialists",
      "list": [
        {
          "name": "Dr. Samhitha Alukur",
          "designation": "Gynecologist & Specialist",
          "image": "images/doctors/sam.svg"
        },
        {
          "name": "Dr. Juhul Patel",
          "designation": "Advanced Laparoscopic Pelvic Surgeon",
          "image": "images/doctors/juhul.svg"
        }
      ]
    },
    "howItWorks": {
      "heading": "A Simple Guide to Your Myomectomy Journey",
      "steps": [
        {
          "title": "Book Consultation",
          "description": "Discuss symptoms and any previous diagnosis."
        },
        {
          "title": "Fibroid Evaluation",
          "description": "Review scans and assess fibroid size, number and location."
        },
        {
          "title": "Treatment Planning",
          "description": "Understand whether myomectomy or another approach may be suitable."
        },
        {
          "title": "Treatment & Recovery",
          "description": "Proceed with appropriate care and structured follow-up."
        }
      ]
    },
    "services": {
      "heading": "Specialized Fibroid Treatment Options",
      "cards": [
        {
          "title": "Fibroid Evaluation",
          "description": "Detailed assessment of your symptoms and fibroid characteristics."
        },
        {
          "title": "Myomectomy",
          "description": "Surgical removal of fibroids while preserving the uterus."
        },
        {
          "title": "Post-Surgical Care",
          "description": "Recovery guidance and continued gynecological follow-up."
        }
      ]
    },
    "whyChooseUs": {
      "heading": "Why Women Trust Us for Fibroid Care",
      "points": [
        {
          "title": "Uterus-Preserving Focus",
          "description": "Evaluate suitable treatment options while considering reproductive goals."
        },
        {
          "title": "Advanced Surgical Care",
          "description": "Appropriate surgical techniques based on the individual condition."
        },
        {
          "title": "Personalized Treatment",
          "description": "Treatment planning based on fibroid characteristics and symptoms."
        },
        {
          "title": "Continued Support",
          "description": "Care from initial evaluation through recovery."
        }
      ]
    },
    "testimonials": {
      "heading": "Stories of Treatment & Recovery",
      "list": [
        {
          "title": "Uterus Preserved & Fibroids Removed",
          "quote": "Getting my fibroids removed while preserving my uterus was my primary goal, and Dr. Samhitha & Dr. Juhul made me feel completely confident.",
          "author": "Divya K.",
          "type": "Myomectomy Care",
          "avatar": "images/user-01.jpg"
        },
        {
          "title": "Empathetic Surgical Care",
          "quote": "Extremely skilled surgical team. The entire team was gentle, thorough, and attentive during recovery.",
          "author": "Shravani B.",
          "type": "Surgical Recovery",
          "avatar": "images/user-02.jpg"
        }
      ]
    },
    "faqs": {
      "intro": "Have questions about myomectomy? Here are answers to common queries.",
      "list": [
        {
          "question": "What is myomectomy?",
          "answer": "Myomectomy is a surgical procedure that removes uterine fibroids while preserving the uterus."
        },
        {
          "question": "How is myomectomy different from hysterectomy?",
          "answer": "Myomectomy removes fibroids while retaining the uterus; hysterectomy involves removal of the uterus."
        },
        {
          "question": "Who may be suitable for myomectomy?",
          "answer": "Suitability depends on fibroid size, number, location, symptoms, overall health and other individual factors."
        },
        {
          "question": "Can myomectomy be considered if I want children in the future?",
          "answer": "Future pregnancy plans are an important factor your gynecologist considers when discussing fibroid treatment."
        },
        {
          "question": "Do all fibroids require surgery?",
          "answer": "No. Treatment depends on your symptoms, fibroid characteristics and individual condition."
        },
        {
          "question": "What tests are needed before myomectomy?",
          "answer": "Your doctor will determine the appropriate examination, imaging and investigations based on your condition."
        },
        {
          "question": "How long does recovery take?",
          "answer": "Recovery varies according to the surgical approach and individual patient."
        }
      ]
    }
  },
  "samhitha-campaign": {
    "title": "Personalized Women's Care With Dr. Samhitha Alukur | Kimaya",
    "metaDescription": "Consult at Kimaya Gynec & Fertility Center with Dr. Samhitha Alukur for gynecology, fertility, pregnancy, and women's health concerns.",
    "hero": {
      "title": "Personalized Women’s Care With Dr. Samhitha Alukur",
      "description": "Consult at Kimaya Gynec & Fertility Center for gynecology, fertility, pregnancy and women’s health concerns.",
      "ctaText": "Book Consultation",
      "image": "images/hero-section-images/dr campain.svg"
    },
    "aboutIntro": {
      "subtitle": "Dr. Samhitha Alukur",
      "heading": "Women’s Healthcare Built Around You",
      "body": "From routine gynecology concerns to fertility and pregnancy care, receive personalized medical attention through every stage of women’s health.",
      "highlights": [
        "Personalized Consultations",
        "Comprehensive Women’s Care",
        "Continued Medical Support"
      ],
      "statCard": {
        "number": "10K+",
        "label": "Women Consulted"
      }
    },
    "aboutDetailed": {
      "heading": "Meet Dr. Samhitha Alukur",
      "body": "At Kimaya Gynec & Fertility Center, the focus is on understanding each patient’s concerns, providing appropriate evaluation and creating an individualized care plan.",
      "features": [
        {
          "title": "Women’s Health Care",
          "description": "Care for gynecological and reproductive health concerns."
        },
        {
          "title": "Personalized Patient Care",
          "description": "Medical guidance based on individual needs and goals."
        }
      ],
      "experienceBadge": {
        "number": "12+",
        "label": "Years Experience"
      }
    },
    "doctors": {
      "heading": "Meet Your Specialist",
      "list": [
        {
          "name": "Dr. Samhitha Alukur",
          "designation": "Senior Gynecologist & Fertility Specialist",
          "image": "images/doctors/sam.svg"
        }
      ]
    },
    "howItWorks": {
      "heading": "Booking Your Consultation Is Simple",
      "steps": [
        {
          "title": "Select Your Concern",
          "description": "Choose the reason for your consultation."
        },
        {
          "title": "Book Dr. Samhitha",
          "description": "Select the doctor’s available appointment."
        },
        {
          "title": "Choose Date & Time",
          "description": "Pick a convenient appointment slot."
        },
        {
          "title": "Visit Kimaya",
          "description": "Attend your consultation and receive personalized guidance."
        }
      ]
    },
    "services": {
      "heading": "Women’s Health Services",
      "cards": [
        {
          "title": "General Gynecology",
          "description": "Period concerns, PCOS, infections and other women’s health needs."
        },
        {
          "title": "Fertility & Preconception Care",
          "description": "Evaluation and guidance for women and couples planning pregnancy."
        },
        {
          "title": "Fibroid & Surgical Gynecology",
          "description": "Evaluation and treatment planning for fibroids and other gynecological conditions."
        }
      ]
    },
    "whyChooseUs": {
      "heading": "Why Patients Choose Dr. Samhitha",
      "points": [
        {
          "title": "Personalized Attention",
          "description": "Every consultation starts by understanding your individual concerns."
        },
        {
          "title": "Comprehensive Women’s Care",
          "description": "Support across different stages of reproductive health."
        },
        {
          "title": "Clear Medical Guidance",
          "description": "Understand your diagnosis and available treatment options."
        },
        {
          "title": "Continued Care",
          "description": "Guidance beyond the first consultation when follow-up is required."
        }
      ]
    },
    "testimonials": {
      "heading": "What Patients Say About Their Care",
      "list": [
        {
          "title": "Attentive & Kind Doctor",
          "quote": "Dr. Samhitha listened to my health concerns patiently and explained the diagnosis in detail.",
          "author": "Sravanthi P.",
          "type": "Gynecology Patient",
          "avatar": "images/user-01.jpg"
        },
        {
          "title": "Empathetic Care",
          "quote": "Felt completely cared for and supported throughout my treatment plan.",
          "author": "Nandini M.",
          "type": "Women's Health",
          "avatar": "images/user-02.jpg"
        }
      ]
    },
    "faqs": {
      "intro": "Have questions about consulting Dr. Samhitha? Here are answers.",
      "list": [
        {
          "question": "What can I consult Dr. Samhitha for?",
          "answer": "Gynecology, menstrual concerns, PCOS, fertility, pregnancy and other women’s health concerns, subject to her verified scope of practice."
        },
        {
          "question": "How do I book an appointment?",
          "answer": "Use the Book Consultation option and select an available appointment."
        },
        {
          "question": "Can I bring previous reports?",
          "answer": "Yes. Previous scans, test results and prescriptions can help during evaluation."
        },
        {
          "question": "Where does Dr. Samhitha consult?",
          "answer": "Kimaya Gynec & Fertility Center."
        }
      ]
    }
  },
  "generic-gynecology": {
    "title": "Women's Health Care for Every Stage of Life | Kimaya",
    "metaDescription": "From irregular periods and PCOS to pregnancy and menopause, get personalized gynecological care for your concerns at Kimaya Center.",
    "hero": {
      "title": "Women’s Health Care for Every Stage of Life",
      "description": "From irregular periods and PCOS to pregnancy and menopause, get personalized gynecological care for your concerns.",
      "ctaText": "Book Gynecology Consultation",
      "image": "images/hero-section-images/generic camp.svg"
    },
    "aboutIntro": {
      "subtitle": "General Gynecology",
      "heading": "Your Health Deserves the Right Gynecology Care",
      "body": "Women’s health needs change throughout life. Kimaya provides personalized consultations, evaluation and treatment guidance for a wide range of gynecological concerns.",
      "highlights": [
        "Experienced Gynecology Care",
        "Personalized Treatment Plans",
        "Continuous Women’s Health Support"
      ],
      "statCard": {
        "number": "10K+",
        "label": "Women Supported"
      }
    },
    "aboutDetailed": {
      "heading": "Your Trusted Partner in Women’s Health",
      "body": "Whether you’re experiencing menstrual problems, pelvic discomfort, PCOS or another concern, our goal is to identify the cause and guide you toward appropriate care.",
      "features": [
        {
          "title": "Comprehensive Women’s Care",
          "description": "Support across different stages of women’s health."
        },
        {
          "title": "Diagnosis Before Treatment",
          "description": "Care plans based on appropriate evaluation and individual needs."
        }
      ],
      "experienceBadge": {
        "number": "12+",
        "label": "Years Experience"
      }
    },
    "doctors": {
      "heading": "Meet Our Gynecology Specialists",
      "list": [
        {
          "name": "Dr. Samhitha Alukur",
          "designation": "Gynecologist & Fertility Specialist",
          "image": "images/doctors/sam.svg"
        },
        {
          "name": "Dr. Juhul Patel",
          "designation": "Advanced Laparoscopic Pelvic Surgeon",
          "image": "images/doctors/juhul.svg"
        }
      ]
    },
    "howItWorks": {
      "heading": "A Simple Guide to Your Gynecology Consultation",
      "steps": [
        {
          "title": "Select Your Concern",
          "description": "Tell us what you’re experiencing."
        },
        {
          "title": "Choose Your Specialist",
          "description": "Book the appropriate gynecologist."
        },
        {
          "title": "Choose Date & Time",
          "description": "Select a convenient appointment."
        },
        {
          "title": "Consult & Get Guidance",
          "description": "Receive evaluation and personalized treatment recommendations."
        }
      ]
    },
    "services": {
      "heading": "Comprehensive Gynecology Services",
      "cards": [
        {
          "title": "Menstrual & PCOS Care",
          "description": "Evaluation for irregular, painful or heavy periods and PCOS concerns."
        },
        {
          "title": "Fibroids & Ovarian Cysts",
          "description": "Diagnosis and treatment planning for common gynecological conditions."
        },
        {
          "title": "Pregnancy & Reproductive Health",
          "description": "Support for pregnancy planning and reproductive health concerns."
        }
      ]
    },
    "whyChooseUs": {
      "heading": "Why Women Trust Kimaya",
      "points": [
        {
          "title": "Comprehensive Gynecology Care",
          "description": "Care for a broad range of women’s health concerns."
        },
        {
          "title": "Personalized Treatment",
          "description": "Plans tailored to your symptoms and medical needs."
        },
        {
          "title": "Experienced Specialists",
          "description": "Professional gynecological evaluation and guidance."
        },
        {
          "title": "Compassionate Support",
          "description": "Patient-focused care in a comfortable environment."
        }
      ]
    },
    "testimonials": {
      "heading": "Women’s Experiences at Kimaya",
      "list": [
        {
          "title": "Thorough & Reassuring",
          "quote": "Got my PCOS symptoms properly evaluated. The doctors gave me a clear diet and treatment plan.",
          "author": "Anusha G.",
          "type": "PCOS Management",
          "avatar": "images/user-01.jpg"
        },
        {
          "title": "Warm & Professional",
          "quote": "Comfortable environment and clear answers to all my gynecology questions.",
          "author": "Deepika V.",
          "type": "Gynecology Care",
          "avatar": "images/user-02.jpg"
        }
      ]
    },
    "faqs": {
      "intro": "Have questions about gynecology care? Here are answers to common questions.",
      "list": [
        {
          "question": "When should I visit a gynecologist?",
          "answer": "Consider a consultation for persistent menstrual changes, pelvic pain, unusual discharge, pregnancy concerns, fertility concerns or other changes in your reproductive health."
        },
        {
          "question": "Should I consult for irregular periods?",
          "answer": "Persistent or significant changes in your menstrual cycle are worth discussing with a gynecologist."
        },
        {
          "question": "Can I consult for PCOS?",
          "answer": "Yes. A gynecologist can evaluate symptoms and discuss appropriate management after assessment."
        },
        {
          "question": "What reports should I bring?",
          "answer": "Bring any previous scans, laboratory reports, prescriptions and relevant medical records."
        },
        {
          "question": "How can I book an appointment?",
          "answer": "Use the Book Consultation option to choose an available appointment."
        }
      ]
    }
  }
};

const targetPath = path.resolve(__dirname, '../data/treatments.json');
fs.writeFileSync(targetPath, JSON.stringify(treatments, null, 2), 'utf8');
console.log('Successfully updated data/treatments.json with complete PDF content!');
