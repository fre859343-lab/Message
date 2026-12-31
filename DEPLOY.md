# অনলাইন ডেমো চালানো

## Render free demo

এই ফোল্ডারে `render.yaml` রয়েছে। Git repository-তে ফাইলগুলো রেখে Render
Blueprint থেকে import করলে free web service-এর সেটিংস পাওয়া যাবে।
Render Free-তে local filesystem স্থায়ী নয়। Restart বা spin-down হলে
প্রোফাইল ও মেসেজ হারাতে পারে। বাস্তব ব্যক্তিগত চ্যাটের জন্য ব্যবহার করবেন না।

এই build Docker সমর্থিত hosting-এ চালানো যায়। এটি পরীক্ষামূলক সংস্করণ।
প্রোফাইল যাচাই করা হয় না এবং ব্যক্তিগত কথোপকথনের গোপনীয়তার নিশ্চয়তা নেই।
বাস্তব ব্যক্তিগত তথ্য বা গুরুত্বপূর্ণ মেসেজ ব্যবহার করবেন না।

## Hosting-এ

1. ZIP extract করে ফোল্ডারটি আপনার hosting service-এ দিন।
2. Dockerfile দিয়ে build ও run করুন।
3. সার্ভিসের port হবে 3000। Hosting আলাদা PORT দিলে সেটি ব্যবহার হবে।
4. `/data`-এ একটি persistent volume যুক্ত করুন। এটি ছাড়া restart হলে ইতিহাস হারাতে পারে।
5. একটি instance চালান। স্বাস্থ্য যাচাইয়ের path `/health`।
6. Hosting service যে URL দেবে সেটি ব্রাউজারে খুলুন।

## Docker দিয়ে স্থানীয় পরীক্ষা

    docker build -t wave-messenger .
    docker run --rm -p 3000:3000 -v wave-data:/data wave-messenger

তারপর http://127.0.0.1:3000 খুলুন।

## সীমাবদ্ধতা

এটি public production messenger নয়। ব্যবহারকারীর পরিচয় যাচাই ও ব্যক্তিগত
তথ্যের জন্য উপযুক্ত ব্যবস্থা ছাড়া বাস্তব ব্যবহারকারীর মেসেজ সংগ্রহ করবেন না।
এই প্যাকেজ কোনো hosting account-এ প্রকাশ করা হয়নি।
