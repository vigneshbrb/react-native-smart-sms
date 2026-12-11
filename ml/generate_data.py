"""Generate the synthetic labeled SMS corpora used to train the on-device classifiers.

No real messages are used: every row comes from the templates below with random slot values.
Deterministic (fixed seed) so the committed CSVs are reproducible:

    python ml/generate_data.py
"""
import csv
import random
from pathlib import Path

rnd = random.Random(20261210)
OUT = Path(__file__).parent / "data"

BANKS = ["HDFC Bank", "ICICI Bank", "SBI", "Axis Bank", "Kotak", "Yes Bank", "PNB", "Bank of Baroda", "IDFC First", "Chase", "Barclays", "HSBC"]
SHOPS = ["Amazon", "Flipkart", "Myntra", "Swiggy", "Zomato", "Ajio", "Nykaa", "BigBasket", "Blinkit", "Meesho", "Uber", "Ola", "Croma", "Reliance Digital", "Tata CLiQ"]
NAMES = ["Asha", "Ravi", "Priya", "Arjun", "Meera", "Karthik", "Divya", "Rahul", "Sneha", "Vikram", "Mom", "Dad", "Anna", "Akka", "John", "Sara"]
PLACES = ["office", "home", "the station", "the mall", "college", "the gym", "the temple", "the airport", "your place", "the cafe"]
TIMES = ["6", "7:30", "8 pm", "10 am", "noon", "tonight", "tomorrow", "in 10 mins", "after lunch", "this evening"]
FOODS = ["dinner", "lunch", "coffee", "biryani", "the movie", "the party", "cricket", "the meeting"]


def amt():
    v = rnd.choice([rnd.randint(10, 999), rnd.randint(1000, 99999)])
    return rnd.choice([f"Rs {v:,}", f"Rs.{v}.00", f"INR {v:,}.00", f"₹{v:,}", f"Rs {v}"])


def acct():
    return rnd.choice(["XX", "xx", "**", "X"]) + str(rnd.randint(1000, 9999))


def date():
    return rnd.choice([f"{rnd.randint(1, 28)}-{rnd.choice(['Jan', 'Feb', 'Mar', 'Oct', 'Nov', 'Dec'])}-25", f"{rnd.randint(1, 28):02d}/{rnd.randint(1, 12):02d}/2025", "today", "yesterday"])


def url():
    return rnd.choice(["http://bit.ly/", "https://amzn.in/", "https://fkrt.it/", "http://tinyurl.com/", "https://", "www."]) + "".join(rnd.choice("abcdefghjkmnpqrstuvwxyz23456789") for _ in range(6)) + rnd.choice(["", ".com", ".in", ".xyz", ".top"])


def code(n=None):
    n = n or rnd.choice([4, 6, 6, 6, 8])
    return str(rnd.randint(10 ** (n - 1), 10 ** n - 1))


def pct():
    return f"{rnd.choice([10, 20, 25, 30, 40, 50, 60, 70, 80])}%"


CATEGORY = {
    "PERSONAL": [
        lambda: f"Hey, are you coming for {rnd.choice(FOODS)} {rnd.choice(TIMES)}?",
        lambda: f"Reached {rnd.choice(PLACES)}. Where are you?",
        lambda: f"Can you pick up milk on the way {rnd.choice(['home', 'back'])}?",
        lambda: f"Happy birthday {rnd.choice(NAMES)}! Have a great year 🎉",
        lambda: f"Call me when you're free",
        lambda: f"I'll be late by {rnd.randint(10, 45)} mins, start without me",
        lambda: f"Did you finish the {rnd.choice(['report', 'assignment', 'slides', 'project'])}?",
        lambda: f"Thanks for {rnd.choice(['yesterday', 'the help', 'dinner', 'coming'])}!",
        lambda: f"Ok see you at {rnd.choice(TIMES)}",
        lambda: f"Good morning! How are you feeling today?",
        lambda: f"Don't forget to bring the {rnd.choice(['keys', 'charger', 'tickets', 'documents'])}",
        lambda: f"Sorry I missed your call, was driving",
        lambda: f"Let's meet at {rnd.choice(PLACES)} at {rnd.choice(TIMES)}",
        lambda: f"Mom is asking if you'll come home this weekend",
        lambda: f"Sent you the photos, check WhatsApp",
        lambda: f"Can I borrow your {rnd.choice(['car', 'laptop', 'notes', 'umbrella'])} tomorrow?",
        lambda: f"I paid for the {rnd.choice(FOODS)}, you can send me your share later",
        lambda: f"Congrats on the new job!! So proud of you",
    ],
    "OTP": [
        lambda: f"{code()} is your OTP for login. Do not share it with anyone. -{rnd.choice(BANKS)}",
        lambda: f"Your verification code is {code()}. Valid for 10 minutes.",
        lambda: f"Use {code()} as your one time password for {rnd.choice(SHOPS)}",
        lambda: f"Dear Customer, {code()} is the OTP for your transaction of {amt()} at {rnd.choice(SHOPS).upper()}. Do not share.",
        lambda: f"<#> {code()} is your {rnd.choice(SHOPS)} verification code. {code(8)}",
        lambda: f"Your {rnd.choice(SHOPS)} sign-in code is {code()}",
        lambda: f"OTP for Aadhaar authentication is {code()} (valid for 10 mins)",
        lambda: f"Your login OTP is {code()}. Never share your OTP. -{rnd.choice(BANKS)}",
        lambda: f"G-{code()} is your Google verification code.",
        lambda: f"Security code: {code(4)}. Enter this to verify your account",
    ],
    "TRANSACTIONS": [
        lambda: f"{amt()} debited from A/c {acct()} on {date()}. Avl Bal {amt()}. -{rnd.choice(BANKS)}",
        lambda: f"Your A/c {acct()} is credited with {amt()} on {date()} by UPI ref {rnd.randint(10 ** 11, 10 ** 12)}",
        lambda: f"Spent {amt()} on {rnd.choice(BANKS)} Credit Card {acct()} at {rnd.choice(SHOPS).upper()} on {date()}",
        lambda: f"UPI txn of {amt()} to {rnd.choice(NAMES)} successful. Ref {rnd.randint(10 ** 11, 10 ** 12)}",
        lambda: f"{amt()} withdrawn from ATM using card {acct()}. Avl bal {amt()}",
        lambda: f"Refund of {amt()} for your {rnd.choice(SHOPS)} order has been credited to your account",
        lambda: f"EMI of {amt()} for loan {acct()} will be auto-debited on {date()}",
        lambda: f"Payment of {amt()} received towards your credit card {acct()}. Thank you",
        lambda: f"Your statement for card {acct()} is generated. Total due {amt()}, min due {amt()}",
        lambda: f"NEFT of {amt()} credited to A/c {acct()} from {rnd.choice(NAMES).upper()} ENTERPRISES",
    ],
    "UPDATES": [
        lambda: f"Your {rnd.choice(SHOPS)} order #{rnd.randint(10 ** 7, 10 ** 8)} has been shipped and will arrive by {date()}",
        lambda: f"Out for delivery: your {rnd.choice(SHOPS)} package will be delivered today",
        lambda: f"PNR {rnd.randint(10 ** 9, 10 ** 10)}: Train {rnd.randint(10000, 22999)} confirmed. Coach B{rnd.randint(1, 9)} Seat {rnd.randint(1, 72)}",
        lambda: f"Reminder: your appointment with Dr. {rnd.choice(NAMES)} is on {date()} at {rnd.choice(TIMES)}",
        lambda: f"Your electricity bill of {amt()} is due on {date()}. Pay on time to avoid late fee",
        lambda: f"Recharge of {amt()} successful. Validity {rnd.choice([28, 56, 84])} days. Data 2GB/day",
        lambda: f"Your booking at {rnd.choice(['Taj', 'Oyo', 'Marriott', 'Lemon Tree'])} is confirmed for {date()}",
        lambda: f"90% of your daily data quota used. {rnd.choice(['Recharge', 'Buy booster'])} to continue",
        lambda: f"Your flight {rnd.choice(['AI', '6E', 'UK', 'SG'])}{rnd.randint(100, 999)} on {date()} is on time. Gate opens 1 hr before",
        lambda: f"Your {rnd.choice(['passport', 'PAN', 'licence'])} application status: dispatched",
        lambda: f"Your order from {rnd.choice(SHOPS)} has been delivered. Rate your experience",
        lambda: f"Scheduled maintenance on {date()} from 2 am to 4 am. Services may be unavailable",
    ],
    "PROMOTIONS": [
        lambda: f"Flat {pct()} off on {rnd.choice(['fashion', 'electronics', 'groceries', 'shoes'])} at {rnd.choice(SHOPS)}! Shop now {url()}",
        lambda: f"BIG SALE is LIVE! Up to {pct()} off + extra cashback. Limited time only. {url()}",
        lambda: f"Use code SAVE{rnd.randint(10, 99)} to get {pct()} off on your next order. T&C apply",
        lambda: f"Hurry! Offer ends tonight. Buy 1 Get 1 free on all {rnd.choice(['pizzas', 'burgers', 'shirts'])}",
        lambda: f"Exclusive deal for you: pre-approved credit card with lifetime free. Apply {url()}",
        lambda: f"Get {amt()} cashback on your first UPI payment. Reply STOP to unsubscribe",
        lambda: f"Weekend special: lowest prices on {rnd.choice(['iPhone', 'TVs', 'laptops', 'ACs'])}. Visit {rnd.choice(SHOPS)}",
        lambda: f"Upgrade to unlimited plan at just {amt()}/month. Recharge now {url()}",
        lambda: f"New arrivals are here! Free delivery on orders above {amt()}",
        lambda: f"Your favourites are back in stock. Don't miss out! {url()}",
    ],
    "SPAM": [
        lambda: f"Congratulations! You have won {amt()} lottery. Claim now {url()}",
        lambda: f"Dear user your KYC will expire today. Update immediately {url()} or account will be blocked",
        lambda: f"Your electricity will be disconnected tonight. Call officer {rnd.randint(6000000000, 9999999999)} immediately",
        lambda: f"Work from home and earn {amt()} per day. Part time job, WhatsApp {rnd.randint(6000000000, 9999999999)}",
        lambda: f"Your PAN card is blocked. Click the link to update: {url()}",
        lambda: f"You are selected for a pre-approved loan of {amt()} without documents. Apply {url()}",
        lambda: f"Bitcoin investment: double your money in 7 days. Join now {url()}",
        lambda: f"Your account has been suspended due to suspicious activity. Verify at {url()}",
        lambda: f"Winner! Your number won a free iPhone. Claim your prize {url()}",
        lambda: f"Dear customer, your parcel is held at customs. Pay {amt()} fee at {url()}",
    ],
}

INTENT = {
    "YES_NO_QUESTION": [lambda: f"Are you coming for {rnd.choice(FOODS)}?", lambda: f"Can you {rnd.choice(['call', 'help', 'come'])} {rnd.choice(TIMES)}?", lambda: "Did you eat?", lambda: f"Will you be at {rnd.choice(PLACES)}?", lambda: "Is it okay if I come over?", lambda: "Do you want anything from the shop?", lambda: "Should I book the tickets?"],
    "TIME_QUESTION": [lambda: "What time should I come?", lambda: "When will you reach?", lambda: "How long will it take?", lambda: f"When are we leaving for {rnd.choice(PLACES)}?", lambda: "By when can you send it?", lambda: "What's your ETA?"],
    "LOCATION_QUESTION": [lambda: "Where are you?", lambda: "Where should we meet?", lambda: "Have you reached?", lambda: "Which place is it?", lambda: "Send me the address", lambda: "Where r u now?"],
    "WELLBEING_QUESTION": [lambda: "How are you?", lambda: "How have you been?", lambda: "Are you okay?", lambda: "How's it going?", lambda: "All good at home?", lambda: "How r u feeling now?"],
    "GREETING": [lambda: "Hi", lambda: "Hello!", lambda: "Hey there", lambda: "Good morning", lambda: "Good night", lambda: "Namaste", lambda: "Hii"],
    "THANKS": [lambda: "Thanks a lot!", lambda: "Thank you so much", lambda: "Thx for the help", lambda: "Really appreciate it", lambda: f"Thanks for {rnd.choice(FOODS)}"],
    "APOLOGY": [lambda: "Sorry I'm late", lambda: "Sorry, missed your call", lambda: "My bad, forgot", lambda: "Apologies for the delay", lambda: "Sorry about yesterday"],
    "CONGRATS": [lambda: "I got the job!!", lambda: "Got promoted today", lambda: "I passed the exam", lambda: "We got engaged!", lambda: "It's a girl!", lambda: "Cleared the interview"],
    "CALL_REQUEST": [lambda: "Call me", lambda: "Can you call me back?", lambda: "Give me a call when free", lambda: "Pick up the phone", lambda: "Ring me asap"],
    "ACK_NEEDED": [lambda: "Let me know", lambda: "On my way", lambda: "Leaving now", lambda: "Please confirm", lambda: "I'm here", lambda: "See you soon"],
    "OTHER": [lambda: f"The {rnd.choice(['weather', 'traffic', 'match'])} is crazy today", lambda: "lol", lambda: f"I saw {rnd.choice(NAMES)} at {rnd.choice(PLACES)}", lambda: "Watching a movie", lambda: "That's funny", lambda: f"Just finished {rnd.choice(FOODS)}"],
}

NOISE = [str.lower, str.upper, lambda s: s, lambda s: s, lambda s: s, lambda s: s.rstrip(".!?"), lambda s: s + " 🙂"]


def build(spec, per_label):
    rows = []
    for label, fns in spec.items():
        for _ in range(per_label):
            rows.append((rnd.choice(NOISE)(rnd.choice(fns)()), label))
    rnd.shuffle(rows)
    return rows


def write(name, rows):
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / name, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["text", "label"])
        w.writerows(rows)
    print(f"{name}: {len(rows)} rows")


if __name__ == "__main__":
    write("sms_category.csv", build(CATEGORY, 600))
    write("reply_intent.csv", build(INTENT, 300))
