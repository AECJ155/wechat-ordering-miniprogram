const { fenToYuan } = require('../../utils/format');
const cartService = require('../../services/cart');

function getInCartQty(dishId) {
  if (!dishId) return 0;
  const res = cartService.getCart();
  if (!res.ok) return 0;
  return (res.data.items || [])
    .filter((item) => item.dishId === dishId)
    .reduce((sum, item) => sum + item.qty, 0);
}

Component({
  properties: {
    show: { type: Boolean, value: false },
    dish: { type: Object, value: {} },
  },
  data: {
    specOptions: [],
    selectedIndex: 0,
    qty: 1,
    maxQty: 99,
    note: '',
    currentPriceText: '0.00',
    subtotalText: '0.00',
  },
  observers: {
    'dish': function (dish) {
      if (!dish || !dish.id) return;
      const specs = Array.isArray(dish.specs) ? dish.specs : [];
      const specOptions = specs.map((spec) =>
        Object.assign({}, spec, { priceText: fenToYuan(spec.priceDelta || 0) })
      );
      const remaining = Math.max(0, (dish.stock || 0) - getInCartQty(dish.id));
      this.setData({
        specOptions: specOptions,
        selectedIndex: 0,
        qty: 1,
        note: '',
        maxQty: Math.max(1, Math.min(99, remaining)),
      }, () => this.updatePriceView());
    },
  },
  methods: {
    updatePriceView() {
      const dish = this.data.dish;
      const spec = this.data.specOptions[this.data.selectedIndex];
      const unit = (dish.price || 0) + (spec ? (spec.priceDelta || 0) : 0);
      const qty = Math.max(1, this.data.qty || 1);
      this.setData({
        currentPriceText: fenToYuan(unit),
        subtotalText: fenToYuan(unit * qty),
      });
    },
    onSelectSpec(event) {
      const index = Number(event.currentTarget.dataset.index);
      this.setData({ selectedIndex: index }, () => this.updatePriceView());
    },
    onQtyChange(event) {
      this.setData({ qty: event.detail.value }, () => this.updatePriceView());
    },
    onNoteInput(event) {
      this.setData({ note: event.detail.value });
    },
    onClose() {
      this.triggerEvent('close');
    },
    onConfirm() {
      const spec = this.data.specOptions[this.data.selectedIndex];
      this.triggerEvent('confirm', {
        dishId: this.data.dish.id,
        specId: spec ? spec.id : '',
        qty: this.data.qty,
        note: this.data.note,
      });
    },
  },
});
