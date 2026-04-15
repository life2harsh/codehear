def calculate_total(items):
    total = 0
    for item in items:
        if item["active"]:
            total += item["price"]
    return total


class InvoiceService:
    def summarize(self, items):
        return calculate_total(items)
